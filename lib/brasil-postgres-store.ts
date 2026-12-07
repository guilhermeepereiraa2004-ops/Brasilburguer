import { Pool, type PoolClient } from 'pg';
import { createBrasilStore, type BrasilPersistence, type BrasilState } from './brasil-store.ts';
import type { BrasilProduct } from '../domain/brasil-cart.ts';
import type { BrasilOrder } from '../domain/brasil-checkout.ts';
import type { FinanceEntry, StockMovement } from '../domain/brasil-admin.ts';

const schema = 'brasil_burguer';
const lock = 'SELECT pg_advisory_xact_lock(616171, 1)';
type Identity = { host: string; database: 'brasil_burguer' | 'brasil_burguer_test' };

/** Custom env names and exact endpoint/database checks prevent using Point's URL. */
export function createBrasilPool(connection: string, expected: Identity) {
  const url = new URL(connection);
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
      url.hostname !== expected.host || database !== expected.database || !url.username || !url.password) {
    throw new Error('A conexão não corresponde ao banco exclusivo da Brasil Burguer.');
  }
  const pool = new Pool({host:url.hostname,port:Number(url.port||5432),database,
    user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),
    ssl:{rejectUnauthorized:true},max:5,connectionTimeoutMillis:10000,idleTimeoutMillis:10000,
    allowExitOnIdle:true,application_name:'brasil-burguer'});
  pool.on('error',()=>console.error('Conexão ociosa do banco Brasil Burguer interrompida.'));
  return pool;
}

async function readState(client: PoolClient): Promise<BrasilState> {
  const identity = await client.query(`SELECT application, schema_version FROM ${schema}.identity WHERE singleton=1`);
  if(identity.rows[0]?.application!=='brasil-burguer'||identity.rows[0]?.schema_version!==1)throw new Error('Identidade do banco Brasil Burguer inválida.');
  const settings = await client.query(`SELECT delivery_fee, next_number, store_open FROM ${schema}.settings WHERE singleton=1`);
  if(!settings.rows[0])throw new Error('Importe os dados da Brasil Burguer antes de ativar o banco.');
  const products = await client.query<BrasilProduct>(`SELECT id,name,category,price,ingredients,image,active,stock,low_stock AS "lowStock",max_qty AS "maxQty" FROM ${schema}.products ORDER BY sort_order`);
  const orders = await client.query<BrasilOrder>(`SELECT id,request_id AS "requestId",number,status,
    to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt",
    to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "updatedAt",
    CASE WHEN completed_at IS NULL THEN NULL ELSE to_char(completed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END AS "completedAt",
    customer,payment,notes,subtotal,delivery_fee AS "deliveryFee",total,reserved_stock AS "reservedStock" FROM ${schema}.orders ORDER BY number DESC`);
  const items = await client.query<ComplementItem>(`SELECT order_id AS "orderId",product_id AS id,name,quantity,unit_price AS "unitPrice",total FROM ${schema}.order_items ORDER BY order_id,position`);
  const byOrder = new Map<string,BrasilOrder['items']>();
  for(const {orderId,...item} of items.rows){const list=byOrder.get(orderId)??[];list.push(item);byOrder.set(orderId,list);}
  for(const order of orders.rows){order.items=byOrder.get(order.id)??[];if(order.completedAt===null)delete order.completedAt;}
  const finance = await client.query<FinanceEntry>(`SELECT id,type,to_char(date,'YYYY-MM-DD') AS date,description,value,to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt" FROM ${schema}.finance_entries ORDER BY ordinal DESC`);
  const movements = await client.query<StockMovement>(`SELECT id,product_id AS "productId",delta,reason,to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt" FROM ${schema}.stock_movements ORDER BY ordinal DESC`);
  const row=settings.rows[0];
  return {version:1,deliveryFee:row.delivery_fee,nextNumber:row.next_number,storeOpen:row.store_open,products:products.rows,orders:orders.rows,finance:finance.rows,movements:movements.rows};
}
type ComplementItem = BrasilOrder['items'][number] & {orderId:string};
const changed = <T extends {id:string}>(rows:T[], previous:T[]) => {
  const before=new Map(previous.map(row=>[row.id,JSON.stringify(row)]));
  return rows.filter(row=>before.get(row.id)!==JSON.stringify(row));
};

/** Only changed rows are written. Historical order item/customer/payment snapshots stay intact. */
async function writeState(client:PoolClient,state:BrasilState,before:BrasilState|null){
  await client.query(`INSERT INTO ${schema}.settings VALUES(1,$1,$2,$3) ON CONFLICT(singleton) DO UPDATE SET delivery_fee=EXCLUDED.delivery_fee,next_number=EXCLUDED.next_number,store_open=EXCLUDED.store_open`,[state.deliveryFee,state.nextNumber,state.storeOpen]);
  const products=changed(state.products,before?.products??[]);
  for(const p of products)await client.query(`INSERT INTO ${schema}.products(id,name,category,price,ingredients,image,active,stock,low_stock,max_qty,sort_order)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,category=EXCLUDED.category,price=EXCLUDED.price,ingredients=EXCLUDED.ingredients,image=EXCLUDED.image,active=EXCLUDED.active,stock=EXCLUDED.stock,low_stock=EXCLUDED.low_stock,max_qty=EXCLUDED.max_qty,sort_order=EXCLUDED.sort_order`,
    [p.id,p.name,p.category,p.price,p.ingredients,p.image,p.active!==false,p.stock??null,p.lowStock??5,p.maxQty??99,state.products.indexOf(p)]);
  const orders=changed(state.orders,before?.orders??[]),oldOrders=new Map((before?.orders??[]).map(o=>[o.id,o]));
  for(const o of orders){
    await client.query(`INSERT INTO ${schema}.orders(id,request_id,number,status,created_at,updated_at,completed_at,customer,payment,notes,subtotal,delivery_fee,total,reserved_stock)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT(id) DO UPDATE SET status=EXCLUDED.status,updated_at=EXCLUDED.updated_at,completed_at=EXCLUDED.completed_at,reserved_stock=EXCLUDED.reserved_stock`,
      [o.id,o.requestId,o.number,o.status,o.createdAt,o.updatedAt,o.completedAt??null,JSON.stringify(o.customer),JSON.stringify(o.payment),o.notes,o.subtotal,o.deliveryFee,o.total,JSON.stringify(o.reservedStock??[])]);
    if(JSON.stringify(oldOrders.get(o.id)?.items)!==JSON.stringify(o.items)){
      if(oldOrders.has(o.id))throw new Error('Os itens de um pedido já registrado não podem ser substituídos.');
      for(const [position,item] of o.items.entries())await client.query(`INSERT INTO ${schema}.order_items VALUES($1,$2,$3,$4,$5,$6,$7)`,[o.id,position,item.id,item.name,item.quantity,item.unitPrice,item.total]);
    }
  }
  for(const e of changed(state.finance,before?.finance??[]).reverse())await client.query(`INSERT INTO ${schema}.finance_entries(id,type,date,description,value,created_at) VALUES($1,$2,$3,$4,$5,$6)`,[e.id,e.type,e.date,e.description,e.value,e.createdAt]);
  for(const m of changed(state.movements,before?.movements??[]).reverse())await client.query(`INSERT INTO ${schema}.stock_movements(id,product_id,delta,reason,created_at) VALUES($1,$2,$3,$4,$5)`,[m.id,m.productId,m.delta,m.reason,m.createdAt]);
}

async function transaction<T>(pool:Pool,readonly:boolean,action:(client:PoolClient)=>Promise<T>):Promise<T>{
  const client=await pool.connect();let broken=false;
  try{
    await client.query(readonly?'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY':'BEGIN');
    await client.query("SET LOCAL statement_timeout='15s'");
    await client.query("SET LOCAL lock_timeout='10s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout='20s'");
    if(!readonly)await client.query(lock);
    const result=await action(client);await client.query('COMMIT');return result;
  }catch(error){try{await client.query('ROLLBACK');}catch{broken=true;}throw error;}
  finally{client.release(broken);}
}
export function createBrasilPostgresStore(pool:Pool){
  const persistence:BrasilPersistence={
    read:()=>transaction(pool,true,readState),
    transaction:action=>transaction(pool,false,async client=>{
      let before:BrasilState|null=null;
      return action({read:async()=>{const state=await readState(client);before=structuredClone(state);return state;},
        write:state=>writeState(client,state,before)});
    })
  };
  return createBrasilStore(persistence);
}
/** Explicit, one-time import into an empty destination; never a startup side effect. */
export async function importBrasilState(pool:Pool,state:BrasilState){
  return transaction(pool,false,async client=>{
    const counts=await client.query(`SELECT (SELECT count(*) FROM ${schema}.settings)+(SELECT count(*) FROM ${schema}.products)+(SELECT count(*) FROM ${schema}.orders)+(SELECT count(*) FROM ${schema}.finance_entries)+(SELECT count(*) FROM ${schema}.stock_movements) AS total`);
    if(Number(counts.rows[0].total)!==0)throw new Error('O banco de destino já tem dados; importação cancelada.');
    await writeState(client,state,null);
    return readState(client);
  });
}
