import "server-only";
import { join } from "node:path";
import products from "@/data/brasil-menu.json";
import { createBrasilLocalStore } from "./brasil-local-store";
import { createBrasilPool, createBrasilPostgresStore } from './brasil-postgres-store';
import { BrasilOrderError } from "@/domain/brasil-checkout";
import { brasilRequestPolicy } from './brasil-request-policy';
import { brasilAdminSession } from './brasil-auth';

// A single queue shared by the route bundles of this localhost Node process.
const localProcess = globalThis as typeof globalThis & { brasilOrderStore?: ReturnType<typeof createBrasilLocalStore> };
function configuredStore(){
  const mode=process.env.BRASIL_STORAGE??'file';
  if(process.env.VERCEL&&mode!=='postgres')throw new Error('Produção exige o banco exclusivo da Brasil Burguer.');
  if(mode==='file')return createBrasilLocalStore(join(process.cwd(),'.brasil-local'),products);
  if(mode!=='postgres'||!process.env.BRASIL_DATABASE_URL||!process.env.BRASIL_DATABASE_EXPECTED_HOST)throw new Error('Configuração do armazenamento Brasil Burguer incompleta.');
  return createBrasilPostgresStore(createBrasilPool(process.env.BRASIL_DATABASE_URL,{host:process.env.BRASIL_DATABASE_EXPECTED_HOST,database:'brasil_burguer'}));
}
export const brasilLocalOrders = localProcess.brasilOrderStore ??= configuredStore();
export const orderJson = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function orderBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 16_384) throw new BrasilOrderError("O pedido excede o tamanho permitido.", 413);
  try { return JSON.parse(text); } catch { throw new BrasilOrderError("Dados do pedido inválidos."); }
}
export async function localOrderRequest(request: Request, action: () => Promise<Response>) {
  const policy=brasilRequestPolicy(request);
  if(!policy.allowed)return orderJson({error:'Origem não permitida.'},403);
  try {
    if(policy.admin&&!policy.local&&!(await brasilAdminSession(request.headers)))return orderJson({error:'Entre novamente no admin para continuar.',code:'UNAUTHORIZED'},401);
    return await action();
  }
  catch (error) {
    if (error instanceof BrasilOrderError) return orderJson({ error: error.message, fields: error.fields, deliveryFee: error.deliveryFee }, error.status);
    console.error('Falha no armazenamento da Brasil Burguer.', error && typeof error==='object' && 'code' in error ? String(error.code) : 'falha interna');
    return orderJson({ error: "Não foi possível acessar os pedidos. Tente novamente." }, 500);
  }
}
