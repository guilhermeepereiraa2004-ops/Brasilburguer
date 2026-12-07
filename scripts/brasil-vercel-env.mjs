import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import nextEnv from '@next/env';
const app=process.cwd();
const link=JSON.parse(fs.readFileSync('.vercel/project.json','utf8'));
if(link.projectId!=='prj_n6xAeSnR1jacGUMVf6oFPQGWtjVs'||link.orgId!=='team_Nc0ZGY5LzE0lSUncNH5rw4Wx')throw Error('Projeto Vercel incorreto.');
const config=path.resolve(app,'../../../work/vercel-brasil-cli');
const cli=path.join(process.env.APPDATA,'npm/node_modules/vercel/dist/vc.js');
if(!fs.existsSync(cli))throw Error('CLI Vercel não localizada.');
const envFile=path.join(app,'.env.local');
let content=fs.readFileSync(envFile,'utf8').replace(/^VERCEL_OIDC_TOKEN=.*(?:\r?\n|$)/gm,'');
content=content.replace(/^BRASIL_APP_URL=.*(?:\r?\n|$)/gm,'').trimEnd()+'\nBRASIL_APP_URL="https://brasil-burguer.vercel.app"\n';
fs.writeFileSync(envFile,content);
nextEnv.loadEnvConfig(app);
for(const key of ['BRASIL_STORAGE','BRASIL_DATABASE_URL','BRASIL_DATABASE_EXPECTED_HOST','BRASIL_AUTH_SECRET','BRASIL_ADMIN_EMAIL','BRASIL_APP_URL']){
  const value=process.env[key];if(!value)throw Error(`Configuração ausente: ${key}`);
  const args=[cli,'env','add',key,'production','--sensitive','--yes','--project','prj_n6xAeSnR1jacGUMVf6oFPQGWtjVs','--scope','guilhermeep2004-9036s-projects','--global-config',config,'--non-interactive'];
  const result=spawnSync(process.execPath,args,{input:value,encoding:'utf8',windowsHide:true});
  if(result.status!==0){
    let diagnostic=String(result.stderr||result.stdout||result.error?.code||'Falha desconhecida');
    for(const envValue of Object.values(process.env))if(envValue&&envValue.length>3)diagnostic=diagnostic.split(envValue).join('[privado]');
    throw Error(`Falha ao salvar ${key}: ${diagnostic}`);
  }
  console.log(`${key}: salvo como segredo em produção.`);
}
