import {getBrasilAuth} from '@/lib/brasil-auth';
import {brasilRequestPolicy} from '@/lib/brasil-request-policy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function handle(request:Request){
  if(!brasilRequestPolicy(request).allowed)return Response.json({error:'Origem não permitida.'},{status:403});
  try{return await getBrasilAuth().handler(request);}catch{return Response.json({error:'Não foi possível acessar o login.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
export const GET=handle;
export const POST=handle;
