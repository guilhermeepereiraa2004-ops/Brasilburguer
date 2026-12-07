import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brasilCartLines,brasilMoney,brasilOrderText,changeBrasilQuantity} from '../domain/brasil-cart.ts';
const products=JSON.parse(readFileSync(new URL('../data/brasil-menu.json',import.meta.url),'utf8'));
test('selection totals combine different products, preserve centavos and never add unknown delivery charges',()=>{
 let cart=changeBrasilQuantity({},'x-salada',2);cart=changeBrasilQuantity(cart,'santa-catarina',1);cart=changeBrasilQuantity(cart,'batata-mini-cheddar',1);
 const lines=brasilCartLines(cart,products);
 assert.equal(lines.reduce((sum,line)=>sum+line.quantity,0),4);
 assert.equal(lines.reduce((sum,line)=>sum+line.total,0),6199);
 const text=brasilOrderText(lines,'  Sem cebola.  ');
 assert.ok(text.includes(brasilMoney(6199)));assert.ok(text.includes('Observações: Sem cebola.'));assert.ok(text.includes('Entrega e disponibilidade: a confirmar'));
 assert.ok(!text.includes('Point'));assert.ok(!text.includes('Pedido confirmado'));
});
test('quantity reductions remove the line, cannot go negative, and unknown or corrupt selections cannot affect totals',()=>{
 const cart=changeBrasilQuantity({'x-salada':2},'x-salada',-2);assert.deepEqual(cart,{});assert.deepEqual(changeBrasilQuantity(cart,'x-salada',-1),{});
 assert.deepEqual(brasilCartLines({unknown:3,'x-salada':-1,'alagoas':1.5},products),[]);
 assert.equal(changeBrasilQuantity({'x-salada':98},'x-salada',5)['x-salada'],99);
 assert.deepEqual(changeBrasilQuantity({},'x-salada',NaN),{});
});
test('the transcribed menu has 4 classics, 8 artisan burgers and 9 fries, and every photo is available locally',()=>{
 assert.equal(new Set(products.map(product=>product.id)).size,21);
 assert.deepEqual(['Clássicos','Artesanais','Batatas'].map(category=>products.filter(product=>product.category===category).length),[4,8,9]);
 for(const product of products){assert.ok(Number.isSafeInteger(product.price)&&product.price>0);const png=readFileSync(new URL('../public'+product.image,import.meta.url));assert.equal(png.subarray(1,4).toString(),'PNG');}
 assert.equal(products.find(product=>product.id==='rio-de-janeiro-duplo').price,3799);
});
test('database access is blocked even if an external connection URL were accidentally inherited',async()=>{
 const {blockExternalDatabase}=await import('../lib/disconnected-copy.ts');
 assert.throws(()=>blockExternalDatabase(),/não utiliza banco de dados/);
});
