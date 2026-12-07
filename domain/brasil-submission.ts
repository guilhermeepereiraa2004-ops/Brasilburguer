import type { BrasilCheckout, CheckoutErrors } from './brasil-checkout.ts';

export type OrderDraft = { cart: Record<string,number>; checkout: BrasilCheckout; notes: string; expectedDeliveryFee: number; expectedPrices: Record<string,number>; items: {id:string;name:string;quantity:number;total:number}[]; total:number };
export type FinanceDraft = { type:'income'|'expense'; date:string; description:string; value:number };
export class BrasilSendError extends Error {
  status:number; fields:CheckoutErrors; deliveryFee?:number;
  constructor(message:string,status:number,fields:CheckoutErrors={},deliveryFee?:number){super(message);this.status=status;this.fields=fields;this.deliveryFee=deliveryFee;}
}
export type PendingSubmission<T> = { id:string; input:T };
/** Owned by the page, so closing a dialog cannot discard an uncertain submission. */
export function createBrasilSubmission<T,R>(newId=()=>crypto.randomUUID()) {
  let pending:PendingSubmission<T>|null=null,flight:Promise<R>|null=null;
  return {
    get pending(){return pending;},
    send(input:T|undefined,transport:(attempt:PendingSubmission<T>)=>Promise<R>):Promise<R>{
      if(flight)return flight;
      if(!pending){if(input===undefined)return Promise.reject(new Error('Não há envio para confirmar.'));pending={id:newId(),input:structuredClone(input)};}
      const attempt=structuredClone(pending);
      flight=Promise.resolve().then(()=>transport(attempt)).then(result=>{pending=null;return result;}).catch(error=>{
        // Our API's 4xx responses are definitive rejections before a write.
        // Network/5xx/invalid responses retain the original identity and payload.
        if(error instanceof BrasilSendError&&error.status>=400&&error.status<500)pending=null;
        throw error;
      }).finally(()=>{flight=null;});
      return flight;
    },
  };
}
export type BrasilSubmission<T,R> = ReturnType<typeof createBrasilSubmission<T,R>>;
export async function readBrasilMutation<T>(response:Response):Promise<T>{
  if(response.status>=400&&response.status<500){
    const data=await response.json().catch(()=>({})) as {error?:string;fields?:CheckoutErrors;deliveryFee?:number};
    throw new BrasilSendError(data.error||'Confira os dados e tente novamente.',response.status,data.fields,data.deliveryFee);
  }
  if(!response.ok)throw new Error('Não foi possível confirmar o envio. Tente confirmar novamente.');
  return await response.json() as T;
}
export async function postBrasilMutation<T>(url:string,input:unknown):Promise<T>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20_000);
  try{return await readBrasilMutation<T>(await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:controller.signal}));}
  finally{clearTimeout(timer);}
}
