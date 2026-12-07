import { brasilLocalOrders, localOrderRequest, orderBody, orderJson } from "@/lib/brasil-order-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { return localOrderRequest(request, async () => {
  const { id } = await context.params, body = await orderBody(request) as { status?: unknown } | null;
  return orderJson({ order: await brasilLocalOrders.setStatus(id, body?.status) });
}); }
