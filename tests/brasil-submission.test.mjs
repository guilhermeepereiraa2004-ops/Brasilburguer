import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {createBrasilSubmission,BrasilSendError,readBrasilMutation} from '../domain/brasil-submission.ts';
import {createBrasilLocalStore} from '../lib/brasil-local-store.ts';
import {emptyCheckout} from '../domain/brasil-checkout.ts';
import {brasilRemaining} from '../domain/brasil-cart.ts';
const products=JSON.parse(await readFile(new URL('../data/brasil-menu.json',import.meta.url),'utf8'));
async function fixture(t){const dir=await mkdtemp(join(tmpdir(),'brasil-submission-test-'));t.after(async()=>{if(dirname(resolve(dir))!==resolve(tmpdir())||!basename(dir).startsWith('brasil-submission-test-'))throw new Error('Unsafe cleanup');await rm(dir,{recursive:true,force:true});});return createBrasilLocalStore(dir,products);}
function draft(){return{cart:{'x-salada':1},expectedPrices:{'x-salada':1200},expectedDeliveryFee:300,notes:'Teste isolado',checkout:{...emptyCheckout(),name:'Cliente Teste',phone:'77999990000',street:'Rua Teste',number:'1',neighborhood:'Centro',city:'Cidade Teste',reference:'Portão azul',payment:'pix'}};}
test('lost response after real commit retries original order identity and immutable payload, even after dialog reopen',async t=>{
 const store=await fixture(t),sender=createBrasilSubmission(),original=draft();
 await assert.rejects(sender.send(original,async({id,input})=>{await store.create({...input,requestId:id});throw new TypeError('Response lost');}));
 const id=sender.pending.id;original.cart['x-salada']=7;original.checkout.name='Alterado';
 // The page-owned sender survives closing/reopening the dialog. Current form edits are ignored until reconciliation.
 const reopenedDialogSender=sender;
 const result=await reopenedDialogSender.send({...draft(),cart:{'x-salada':5}},({id,input})=>store.create({...input,requestId:id}));
 assert.equal(result.requestId,id);assert.equal(result.items[0].quantity,1);assert.equal(result.customer.name,'Cliente Teste');assert.equal((await store.read()).orders.length,1);assert.equal(sender.pending,null);
});
test('definitive price/validation rejection releases the attempt for a fresh review',async()=>{
 let sequence=0;const sender=createBrasilSubmission(()=>`attempt-${++sequence}`);
 await assert.rejects(sender.send(draft(),()=>Promise.reject(new BrasilSendError('Preço alterado',409))));assert.equal(sender.pending,null);
 const result=await sender.send(draft(),async attempt=>attempt.id);assert.equal(result,'attempt-2');
});
test('concurrent sends share one request, and invalid/5xx responses keep an uncertain attempt',async()=>{
 const sender=createBrasilSubmission();let release,calls=0;const transport=async()=>{calls++;return await new Promise(resolve=>{release=resolve;});};
 const one=sender.send(draft(),transport),two=sender.send(draft(),transport);assert.equal(one,two);await Promise.resolve();assert.equal(calls,1);release('ok');await one;
 await assert.rejects(sender.send(draft(),()=>readBrasilMutation(new Response('{}',{status:500}))));assert.ok(sender.pending);
 const id=sender.pending.id;await assert.rejects(sender.send(undefined,()=>readBrasilMutation(new Response('bad json',{status:201}))));assert.equal(sender.pending.id,id);
});
test('lost finance response preserves original amount and server rejects same ID with changed contents',async t=>{
 const store=await fixture(t),sender=createBrasilSubmission(),entry={type:'expense',value:500,date:'2026-11-30',description:'Embalagens teste'};
 await assert.rejects(sender.send(entry,async({id,input})=>{await store.manage({kind:'finance',id,...input});throw new Error('Lost');}));const id=sender.pending.id;
 await assert.rejects(store.manage({kind:'finance',id,...entry,value:800}),e=>e.status===409);
 await sender.send({...entry,value:800},async({id,input})=>{await store.manage({kind:'finance',id,...input});return{ok:true};});
 assert.equal((await store.read()).finance.length,1);assert.equal((await store.read()).finance[0].value,500);
});
test('detail remaining quantity includes stock, product cap and items already in the bag',()=>{
 const p={...products[0],stock:4,maxQty:2};assert.equal(brasilRemaining(p,0),2);assert.equal(brasilRemaining(p,1),1);assert.equal(brasilRemaining({...p,stock:1},0),1);assert.equal(brasilRemaining({...p,active:false},0),0);assert.equal(brasilRemaining(p,8),0);
});
