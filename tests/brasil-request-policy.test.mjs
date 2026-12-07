import test from 'node:test';
import assert from 'node:assert/strict';
import {brasilRequestPolicy} from '../lib/brasil-request-policy.ts';
const config={vercel:'1',productionHost:'brasil-burguer.vercel.app',deploymentHost:'brasil-burguer-deploy.vercel.app'};
function request(path,method='GET',headers={}){return new Request(`https://brasil-burguer.vercel.app${path}`,{method,headers:{host:'brasil-burguer.vercel.app',...headers}});}
test('production only accepts configured hosts and same-origin requests',()=>{
  assert.equal(brasilRequestPolicy(request('/api/catalog'),config).allowed,true);
  for(const headers of [{host:'evil.vercel.app'},{host:'localhost:5184'},{origin:'https://evil.example'},{origin:'http://brasil-burguer.vercel.app'},{origin:'invalid'},{'sec-fetch-site':'cross-site'}])assert.equal(brasilRequestPolicy(request('/api/catalog','GET',headers),config).allowed,false);
  assert.equal(brasilRequestPolicy(request('/api/catalog','GET',{host:'evil.example','x-forwarded-host':'brasil-burguer.vercel.app'}),config).allowed,false);
});
test('catalog, fee and order submission are public; all management paths require auth',()=>{
  for(const [path,method]of [['/api/catalog','GET'],['/api/brasil/settings','GET'],['/api/brasil/orders','POST']])assert.deepEqual(brasilRequestPolicy(request(path,method),config),{allowed:true,local:false,admin:false});
  for(const path of ['/api/brasil/admin','/api/brasil/admin/orders','/api/brasil/admin/settings','/api/brasil/admin/orders/123','/api/brasil/orders'])assert.equal(brasilRequestPolicy(request(path),config).admin,true);
});
test('localhost convenience cannot bypass Vercel auth and can be disabled for local verification',()=>{
  const local=new Request('http://127.0.0.1:5184/api/brasil/admin',{headers:{host:'127.0.0.1:5184'}});
  assert.equal(brasilRequestPolicy(local,{}).local,true);
  assert.equal(brasilRequestPolicy(local,{authRequired:'1'}).local,false);
  assert.equal(brasilRequestPolicy(local,config).allowed,false);
});
