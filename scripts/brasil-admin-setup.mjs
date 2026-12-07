import nextEnv from '@next/env';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {getMigrations} from 'better-auth/db/migration';
import {createBrasilPool} from '../lib/brasil-postgres-store.ts';
import {brasilAuthOptions,createBrasilAuth} from '../lib/brasil-auth-config.ts';
nextEnv.loadEnvConfig(process.cwd());
const email='guilhermee.p2004@gmail.com',envPath=resolve('.env.local'),credentialPath=resolve('../../../work/brasil-burguer-admin-acesso.txt');
let env=await readFile(envPath,'utf8');
let secret=process.env.BRASIL_AUTH_SECRET;
if(!secret){secret=randomBytes(48).toString('base64url');env+=`\nBRASIL_AUTH_SECRET=${secret}\nBRASIL_ADMIN_EMAIL=${email}\n`;await writeFile(envPath,env,{mode:0o600});}
const pool=createBrasilPool(process.env.BRASIL_DATABASE_URL,{host:process.env.BRASIL_DATABASE_EXPECTED_HOST,database:'brasil_burguer'});
try{
  if((await pool.query("SELECT application FROM brasil_burguer.identity WHERE singleton=1")).rows[0]?.application!=='brasil-burguer')throw new Error('Destino inválido.');
  const options=brasilAuthOptions(pool,secret,{baseURL:'http://127.0.0.1:5184',trustedOrigins:['http://127.0.0.1:5184'],secure:false});
  const migrations=await getMigrations(options);
  if(migrations.unsafeChanges.length)throw new Error('A migração de autenticação exige revisão.');
  const sql=await migrations.compileMigrations();
  await writeFile(resolve('db/brasil/002-admin-auth.sql'),`-- Generated for Better Auth 1.7.12; exclusive Brasil Burguer admin tables.\nDO $$ BEGIN IF current_database() NOT IN ('brasil_burguer','brasil_burguer_test') THEN RAISE EXCEPTION 'Destino inválido'; END IF; END $$;\n${sql}\n`);
  await migrations.runMigrations();
  const users=await pool.query('SELECT id,email FROM brasil_auth_user');
  if(users.rows.length){if(users.rows.length!==1||users.rows[0].email!==email)throw new Error('Conta administrativa existente diferente do destino.');console.log('Administrador já existe; nenhuma senha alterada.');}
  else{
    const password=randomBytes(24).toString('base64url');
    const auth=createBrasilAuth(pool,secret,{provision:true,secure:false,baseURL:'http://127.0.0.1:5184'});
    const result=await auth.api.signUpEmail({body:{name:'Brasil Burguer',email,username:'admin',password}});
    await pool.query('UPDATE brasil_auth_user SET "emailVerified"=true WHERE id=$1',[result.user.id]);
    await mkdir(resolve('../../../work'),{recursive:true});
    await writeFile(credentialPath,`Brasil Burguer — acesso exclusivo ao admin\n\nUsuário: admin\nSenha: ${password}\n\nEntre em /admin/login no site publicado.\nEsta senha é exclusiva da Brasil Burguer. Não compartilhe este arquivo.\n`,{flag:'wx',mode:0o600});
    console.log('Administrador Brasil Burguer criado. Acesso salvo em arquivo local privado; senha não exibida.');
  }
}finally{await pool.end();}
