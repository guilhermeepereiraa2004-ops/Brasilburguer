import 'server-only';
import {createBrasilPool} from './brasil-postgres-store';
import {createBrasilAuth} from './brasil-auth-config';
import {brasilAllowedHosts,brasilHostConfig} from './brasil-request-policy';
const runtime=globalThis as typeof globalThis&{brasilAdminAuth?:ReturnType<typeof createBrasilAuth>};
export function getBrasilAuth(){
  if(runtime.brasilAdminAuth)return runtime.brasilAdminAuth;
  const secret=process.env.BRASIL_AUTH_SECRET,url=process.env.BRASIL_DATABASE_URL,host=process.env.BRASIL_DATABASE_EXPECTED_HOST;
  if(!secret||secret.length<32||!url||!host||!process.env.BRASIL_ADMIN_EMAIL)throw new Error('Configure o acesso administrativo da Brasil Burguer.');
  const origins=[...brasilAllowedHosts(brasilHostConfig())].map(h=>`https://${h}`);
  if(!process.env.VERCEL)origins.push('http://127.0.0.1:5184','http://localhost:5184');
  return runtime.brasilAdminAuth=createBrasilAuth(createBrasilPool(url,{host,database:'brasil_burguer'}),secret,{baseURL:process.env.BRASIL_APP_URL,trustedOrigins:origins,secure:!!process.env.VERCEL});
}
export async function brasilAdminSession(headers:Headers){
  const session=await getBrasilAuth().api.getSession({headers});
  if(!session||session.user.email.toLowerCase()!==process.env.BRASIL_ADMIN_EMAIL?.toLowerCase()||!session.user.emailVerified)return null;
  return session;
}
