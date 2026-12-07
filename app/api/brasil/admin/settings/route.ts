import { brasilLocalOrders, localOrderRequest, orderBody, orderJson } from "@/lib/brasil-order-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function PUT(request: Request) { return localOrderRequest(request, async () => {
  const body = await orderBody(request) as { deliveryFee?: unknown } | null;
  return orderJson({ deliveryFee: await brasilLocalOrders.setDeliveryFee(body?.deliveryFee) });
}); }
