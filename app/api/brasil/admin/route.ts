import { brasilLocalOrders, localOrderRequest, orderBody, orderJson } from '@/lib/brasil-order-service';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export function GET(request: Request) { return localOrderRequest(request, async () => { const {orders,products,deliveryFee,storeOpen,movements,finance} = await brasilLocalOrders.read(); return orderJson({orders,products,deliveryFee,storeOpen,movements,finance}); }); }
export function POST(request: Request) { return localOrderRequest(request, async () => { await brasilLocalOrders.manage(await orderBody(request)); return orderJson({ok:true}); }); }
