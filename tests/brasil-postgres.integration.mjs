import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import nextEnv from '@next/env';
import {createBrasilPool,createBrasilPostgresStore,importBrasilState} from '../lib/brasil-postgres-store.ts';
import {initialBrasilState} from '../lib/brasil-store.ts';
import {emptyCheckout} from '../domain/brasil-checkout.ts';
import {businessDay} from '../domain/brasil-admin.ts';
nextEnv.loadEnvConfig(process.cwd());

// Explicit integration suite. Always a distinct database; never the operational one.
test('Neon: isolated database validates persistence, concurrent requests and transaction rollback',async t=>{
  const original=new URL(process.env.BRASIL_DATABASE_URL);
  assert.equal(original.pathname,'/brasil_burguer');
  assert.equal(original.hostname,process.env.BRASIL_DATABASE_EXPECTED_HOST);
  const qa=new URL(original);qa.pathname='/brasil_burguer_test';
  const expected={host:qa.hostname,database:'brasil_burguer_test'};
  const pool=createBrasilPool(qa.href,expected),other=createBrasilPool(qa.href,expected);
  let owned=false;
  t.after(async()=>{
    try{
      if(owned){
        assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'brasil_burguer_test');
        await pool.query('DROP TRIGGER IF EXISTS qa_reject_line ON brasil_burguer.order_items');
        await pool.query('DROP FUNCTION IF EXISTS brasil_burguer.qa_reject_line()');
        await pool.query('TRUNCATE brasil_burguer.order_items,brasil_burguer.orders,brasil_burguer.stock_movements,brasil_burguer.finance_entries,brasil_burguer.products,brasil_burguer.settings RESTART IDENTITY');
      }
    }finally{await Promise.all([pool.end(),other.end()]);}
  });
  await pool.query(await readFile(new URL('../db/brasil/001-initial.sql',import.meta.url),'utf8'));
  const baseline=await pool.query('SELECT (SELECT count(*) FROM brasil_burguer.settings)+(SELECT count(*) FROM brasil_burguer.orders)+(SELECT count(*) FROM brasil_burguer.products)+(SELECT count(*) FROM brasil_burguer.finance_entries)+(SELECT count(*) FROM brasil_burguer.stock_movements) AS n');
  assert.equal(Number(baseline.rows[0].n),0,'QA destination is not empty; nothing will be replaced');owned=true;
  const products=JSON.parse(await readFile(new URL('../data/brasil-menu.json',import.meta.url),'utf8'));
  const seed=initialBrasilState(products);await importBrasilState(pool,seed);
  const a=createBrasilPostgresStore(pool),b=createBrasilPostgresStore(other);
  const request=(quantity=2)=>({requestId:randomUUID(),cart:{'x-salada':quantity},expectedPrices:{'x-salada':1200},expectedDeliveryFee:300,notes:'QA isolado Neon',checkout:{...emptyCheckout(),name:'Cliente Teste Neon',phone:'77999990000',street:'Rua Teste',number:'1',neighborhood:'Centro',city:'Cidade Teste',reference:'Portão azul',payment:'cash',needsChange:'yes',cashAmount:'50,00'}});
  await t.test('wrong host/database refused before connecting and populated import refused',async()=>{
    assert.throws(()=>createBrasilPool(original.href,expected));
    assert.throws(()=>createBrasilPool(qa.href,{...expected,host:'point.invalid.neon.tech'}));
    await assert.rejects(importBrasilState(pool,seed),/já tem dados/);
    assert.equal((await a.read()).products.length,21);
  });
  let first;
  await t.test('separate connection pools share idempotency, numbering and cash totals',async()=>{
    const input=request();const results=await Promise.all(Array.from({length:6},(_,i)=>(i%2?a:b).create(input)));
    assert.equal(new Set(results.map(o=>o.id)).size,1);first=results[0];
    assert.equal(first.number,1);assert.equal(first.total,2700);assert.equal(first.payment.change,2300);
    assert.equal((await b.read()).orders.length,1);
  });
  await t.test('simultaneous stock reservations cannot oversell and cancel restores once',async()=>{
    await a.manage({kind:'stock',id:'x-salada',stock:3,lowStock:1,reason:'QA saldo inicial'});
    const results=await Promise.allSettled([a.create(request()),b.create(request())]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
    const accepted=results.find(r=>r.status==='fulfilled').value;
    assert.equal((await b.read()).products[0].stock,1);
    await Promise.all([a.setStatus(accepted.id,'cancelled'),b.setStatus(accepted.id,'cancelled')]);
    const state=await a.read();assert.equal(state.products[0].stock,3);
    assert.equal(state.movements.filter(m=>m.reason.startsWith('Cancelamento')).length,1);
  });
  await t.test('a database failure after stock/number writes rolls the entire order back',async()=>{
    await pool.query("CREATE FUNCTION brasil_burguer.qa_reject_line() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'QA failure after stock update'; END $$");
    await pool.query('CREATE TRIGGER qa_reject_line BEFORE INSERT ON brasil_burguer.order_items FOR EACH ROW EXECUTE FUNCTION brasil_burguer.qa_reject_line()');
    const before=await a.read();await assert.rejects(b.create(request(1)),/QA failure/);
    assert.deepEqual(await b.read(),before);
    await pool.query('DROP TRIGGER qa_reject_line ON brasil_burguer.order_items');
    await pool.query('DROP FUNCTION brasil_burguer.qa_reject_line()');
  });
  await t.test('historical prices survive edits, closed store accepts only committed retries',async()=>{
    await a.manage({kind:'price',id:'x-salada',price:1500});
    await assert.rejects(b.create(request()),e=>e.status===409);
    await a.manage({kind:'store',open:false});
    assert.equal((await b.create({...request(),requestId:first.requestId})).id,first.id);
    await assert.rejects(b.create(request()),e=>e.status===409);
    const state=await a.read();assert.equal(state.orders.find(o=>o.id===first.id).items[0].unitPrice,1200);
  });
  await t.test('finance is idempotent across connections and conflicting payload is refused',async()=>{
    const entry={kind:'finance',id:randomUUID(),type:'expense',value:500,description:'QA embalagens',date:businessDay()};
    await Promise.all([a.manage(entry),b.manage(entry)]);
    assert.equal((await b.read()).finance.length,1);
    await assert.rejects(a.manage({...entry,value:800}),e=>e.status===409);
    assert.equal((await a.read()).finance[0].value,500);
  });
});
