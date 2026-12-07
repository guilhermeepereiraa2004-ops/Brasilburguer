import { brasilLocalOrders, localOrderRequest, orderJson } from "@/lib/brasil-order-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) { return localOrderRequest(request, async () => { const state = await brasilLocalOrders.read(); return orderJson({deliveryFee:state.deliveryFee,storeOpen:state.storeOpen}); }); }
