import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { emptyCheckout } from '../domain/brasil-checkout.ts';
import { createBrasilLocalStore } from '../lib/brasil-local-store.ts';
const products=JSON.parse(await readFile(new URL('../data/brasil-menu.json',import.meta.url),'utf8'));
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'brasil-orders-test-'));
 t.after(async()=>{if(dirname(resolve(directory))!==resolve(tmpdir())||!basename(directory).startsWith('brasil-orders-test-'))throw new Error('Unsafe test cleanup');await rm(directory,{recursive:true,force:true});});
 return{directory,store:createBrasilLocalStore(directory,products)};
}
const request=()=>({requestId:randomUUID(),cart:{'x-salada':2},notes:'Teste isolado.',expectedDeliveryFee:300,checkout:{...emptyCheckout(),name:'Cliente Teste',phone:'77999990000',street:'Rua Teste',number:'123',neighborhood:'Bairro Teste',city:'Cidade Teste',reference:'Portão azul',payment:'cash',needsChange:'yes',cashAmount:'50,00'}});
test('orders and delivery settings persist across store instances without any database',async t=>{
 const {directory,store}=await fixture(t);assert.equal((await store.read()).deliveryFee,300);
 const order=await store.create(request());assert.equal(order.number,1);assert.equal(order.total,2700);assert.equal(order.payment.change,2300);
 await store.setDeliveryFee(500);await store.setStatus(order.id,'preparing');
 const reopened=await createBrasilLocalStore(directory,products).read();assert.equal(reopened.deliveryFee,500);assert.equal(reopened.orders[0].status,'preparing');assert.equal(reopened.orders[0].deliveryFee,300);
});
test('retrying and concurrent submissions do not duplicate orders or lose numbering',async t=>{
 const{store}=await fixture(t),same=request();
 const orders=await Promise.all(Array.from({length:12},()=>store.create(same)));
 assert.equal(new Set(orders.map(order=>order.id)).size,1);assert.equal((await store.read()).orders.length,1);
 const distinct=await Promise.all(Array.from({length:5},()=>store.create(request())));
 assert.deepEqual(distinct.map(order=>order.number),[2,3,4,5,6]);assert.equal((await store.read()).orders.length,6);
});
test('a changed fee requires a fresh review, while a successful retry keeps the original totals',async t=>{
 const{store}=await fixture(t),input=request(),first=await store.create(input);
 await store.setDeliveryFee(500);assert.equal((await store.create(input)).id,first.id);
 await assert.rejects(store.create(request()),error=>error.status===409&&error.deliveryFee===500);
 await assert.rejects(store.setDeliveryFee(-1));await assert.rejects(store.setDeliveryFee(3.5));
 await assert.rejects(store.setStatus(first.id,'unknown'));assert.equal((await store.read()).orders.length,1);
});
