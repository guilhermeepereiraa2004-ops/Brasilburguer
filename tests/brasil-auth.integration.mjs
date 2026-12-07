import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {getMigrations} from 'better-auth/db/migration';
import nextEnv from '@next/env';
import {createBrasilPool} from '../lib/brasil-postgres-store.ts';
import {brasilAuthOptions,createBrasilAuth} from '../lib/brasil-auth-config.ts';
nextEnv.loadEnvConfig(process.cwd());
test('Brasil admin: isolated authentication, disabled signup, session revocation and shared rate limit',async t=>{
  const url=new URL(process.env.BRASIL_DATABASE_URL);assert.equal(url.pathname,'/brasil_burguer');url.pathname='/brasil_burguer_test';
  const pool=createBrasilPool(url.href,{host:process.env.BRASIL_DATABASE_EXPECTED_HOST,database:'brasil_burguer_test'}),secret=randomBytes(48).toString('base64url');
  const origin='http://127.0.0.1:5184',options={baseURL:origin,secure:false,trustedOrigins:[origin]};
  let own=false;
  t.after(async()=>{try{if(own){assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'brasil_burguer_test');await pool.query('DELETE FROM brasil_auth_session');await pool.query('DELETE FROM brasil_auth_account');await pool.query('DELETE FROM brasil_auth_user');await pool.query('DELETE FROM brasil_auth_verification');await pool.query('DELETE FROM brasil_auth_rate_limit');}}finally{await pool.end();}});
  const plan=await getMigrations(brasilAuthOptions(pool,secret,options));await plan.runMigrations();
  assert.equal(Number((await pool.query('SELECT count(*) AS n FROM brasil_auth_user')).rows[0].n),0,'QA auth has existing users; nothing will be changed');own=true;
  const password=randomBytes(24).toString('base64url');
  const provision=createBrasilAuth(pool,secret,{...options,provision:true});
  const result=await provision.api.signUpEmail({body:{name:'QA Brasil',email:'qa@brasil.invalid',username:'qaadmin',password}});
  await pool.query('UPDATE brasil_auth_user SET "emailVerified"=true WHERE id=$1',[result.user.id]);
  const a=createBrasilAuth(pool,secret,options),b=createBrasilAuth(pool,secret,options);
  const request=(path,body,cookie)=>new Request(`${origin}/api/brasil/auth/${path}`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','x-forwarded-for':'127.0.0.1',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
  await t.test('public signup cannot create an admin',async()=>{
    const response=await a.handler(request('sign-up/email',{name:'Intruso',email:'intruso@brasil.invalid',username:'intruso',password}));assert.ok([400,403,404].includes(response.status));assert.equal(Number((await pool.query('SELECT count(*) AS n FROM brasil_auth_user')).rows[0].n),1);
  });
  let cookie;
  await t.test('correct login creates HTTP-only session recognized by another auth instance',async()=>{
    const response=await a.handler(request('sign-in/username',{username:'qaadmin',password}));assert.equal(response.status,200);
    const cookies=response.headers.getSetCookie();assert.ok(cookies.some(c=>/httponly/i.test(c)));cookie=cookies.map(c=>c.split(';')[0]).join('; ');
    const session=await b.api.getSession({headers:new Headers({Cookie:cookie})});assert.equal(session.user.id,result.user.id);assert.equal(session.user.emailVerified,true);
  });
  await t.test('foreign origin is rejected and logout revokes the session in the database',async()=>{
    const foreign=request('sign-out',{},cookie);foreign.headers.set('Origin','https://evil.invalid');assert.equal((await a.handler(foreign)).status,403);
    assert.equal((await b.handler(request('sign-out',{},cookie))).status,200);assert.equal(await a.api.getSession({headers:new Headers({Cookie:cookie})}),null);
  });
  await t.test('failed login attempts share database rate limits across instances',async()=>{
    await pool.query('DELETE FROM brasil_auth_rate_limit');let statuses=[];
    for(let i=0;i<6;i++)statuses.push((await(i%2?a:b).handler(request('sign-in/username',{username:'qaadmin',password:'senha-errada-de-qa'}))).status);
    assert.ok(statuses.slice(0,5).every(s=>s===401));assert.equal(statuses[5],429);
  });
});
