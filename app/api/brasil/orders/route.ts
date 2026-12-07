import { brasilLocalOrders, localOrderRequest, orderBody, orderJson } from "@/lib/brasil-order-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) { return localOrderRequest(request, async () => orderJson({ order: await brasilLocalOrders.create(await orderBody(request)) }, 201)); }
