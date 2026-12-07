import nextEnv from '@next/env';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createBrasilPool,createBrasilPostgresStore,importBrasilState} from '../lib/brasil-postgres-store.ts';
import {createBrasilLocalStore} from '../lib/brasil-local-store.ts';
nextEnv.loadEnvConfig(process.cwd());
const mode=process.argv[2];
if(!['apply','verify'].includes(mode))throw new Error('Use apply ou verify.');
const url=process.env.BRASIL_DATABASE_URL,host=process.env.BRASIL_DATABASE_EXPECTED_HOST;
if(!url||!host)throw new Error('Configure a conexão privada da Brasil Burguer.');
const pool=createBrasilPool(url,{host,database:'brasil_burguer'});
const products=JSON.parse(await readFile(new URL('../data/brasil-menu.json',import.meta.url),'utf8'));
try{
  if(mode==='apply'){
    const client=await pool.connect();
    try{await client.query('BEGIN');await client.query(await readFile(new URL('../db/brasil/001-initial.sql',import.meta.url),'utf8'));await client.query('COMMIT');}
    catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
    const original=await createBrasilLocalStore(join(process.cwd(),'.brasil-local'),products).read();
    await importBrasilState(pool,original);
  }
  const state=await createBrasilPostgresStore(pool).read();
  if(mode==='apply'){
    const original=await createBrasilLocalStore(join(process.cwd(),'.brasil-local'),products).read();
    // Compare every stored business field, allowing SQL's explicit empty reservation arrays.
    const normalize=value=>Array.isArray(value)?value.map(normalize):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,normalize(v)])):value;
    const source=structuredClone(original);for(const o of source.orders)o.reservedStock??=[];
    assert.deepEqual(normalize(state),normalize(source));
  }
  console.log(JSON.stringify({database:'brasil_burguer',verified:true,products:state.products.length,orders:state.orders.length,finance:state.finance.length,movements:state.movements.length,deliveryFee:state.deliveryFee,nextNumber:state.nextNumber}));
}finally{await pool.end();}
