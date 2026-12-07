import { brasilLocalOrders, localOrderRequest, orderJson } from "@/lib/brasil-order-service";
export const dynamic = "force-dynamic";
export function GET(request: Request) { return localOrderRequest(request, async () => { const state = await brasilLocalOrders.read(); return orderJson({ brand: 'Brasil Burguer', products: state.products, orderingEnabled: state.storeOpen, deliveryFee: state.deliveryFee }); }); }
