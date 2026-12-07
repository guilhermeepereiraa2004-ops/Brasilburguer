import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { emptyCheckout, parseBrasilAmount, prepareBrasilOrder, validateCheckout } from '../domain/brasil-checkout.ts';
const products=JSON.parse(readFileSync(new URL('../data/brasil-menu.json',import.meta.url),'utf8'));
export const validCheckout=()=>({...emptyCheckout(),name:'Cliente Teste',phone:'77999990000',street:'Rua Teste',number:'123',neighborhood:'Bairro Teste',city:'Cidade Teste',reference:'Portão azul de teste',payment:'cash',needsChange:'yes',cashAmount:'50,00'});
const payload=()=>({requestId:randomUUID(),cart:{'santa-catarina':1},checkout:validCheckout(),notes:'Sem observação.',expectedDeliveryFee:300});
test('currency parser keeps centavos exact and rejects invalid or unsafe money',()=>{
 for(const [text,value] of [['50',5000],['50,5',5050],['50.50',5050],['1.234,56',123456],['0,01',1],['0',0]]) assert.equal(parseBrasilAmount(text),value);
 for(const text of ['', '-1', 'NaN', '1e5', '1,234', '1.23,45', '99999999999999']) assert.equal(parseBrasilAmount(text),null);
});
test('cash change includes delivery and is calculated without floating point errors',()=>{
 const order=prepareBrasilOrder(payload(),products,300);
 assert.equal(order.subtotal,2799); assert.equal(order.total,3099); assert.equal(order.payment.cashReceived,5000); assert.equal(order.payment.change,1901);
 const exact=payload(); exact.checkout.cashAmount='30,99'; assert.equal(prepareBrasilOrder(exact,products,300).payment.change,0);
 const low=payload(); low.checkout.cashAmount='30'; assert.throws(()=>prepareBrasilOrder(low,products,300),error=>Boolean(error.fields.cashAmount));
});
test('all four payment methods work and only cash with change records tendered money',()=>{
 for(const method of ['credit','debit','pix','cash']){
  const input=payload();input.checkout.payment=method;input.checkout.needsChange='no';
  const order=prepareBrasilOrder(input,products,300);assert.equal(order.payment.method,method);assert.equal(order.payment.cashReceived,null);assert.equal(order.payment.change,null);
 }
 const input=payload(); input.checkout.needsChange=''; assert.throws(()=>prepareBrasilOrder(input,products,300),error=>Boolean(error.fields.needsChange));
});
test('recipient, phone and reference are required and arbitrary payment keys are rejected',()=>{
 const data=emptyCheckout(),errors=validateCheckout(data,1500);
 for(const field of ['name','phone','street','number','neighborhood','city','reference','payment'])assert.ok(errors[field]);
 const input=payload();input.checkout.payment='constructor';assert.throws(()=>prepareBrasilOrder(input,products,300),error=>Boolean(error.fields.payment));
 const valid=validCheckout(); valid.number='S/N'; valid.payment='pix'; assert.deepEqual(validateCheckout(valid,1500),{});
});
test('prices come from the ready-made catalog and invalid quantities cannot create orders',()=>{
 const input=payload(); input.total=1; input.subtotal=1; input.price=1;
 assert.equal(prepareBrasilOrder(input,products,300).total,3099);
 for(const cart of [{},{unknown:1},{'x-salada':0},{'x-salada':100},{'x-salada':1.5}])assert.throws(()=>prepareBrasilOrder({...payload(),cart},products,300));
 assert.throws(()=>prepareBrasilOrder(payload(),products,500),error=>error.status===409&&error.deliveryFee===500);
});
