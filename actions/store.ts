import { getDb, getStore } from "@/db";
import { StoreClosedError } from "@/domain/store-status";
import { validateCashChange, validatePaymentMethod } from "@/domain/payment";
import { validateCart, validateBurgerRecipients } from "@/domain/cart";
import { reserveOrder } from "@/db/order-reservation";
import { readBoardOrders } from "@/db/board-orders";
import { adjustIngredientStock } from "@/db/stock-adjustment";
import { getTrackingSecret, orderConfirmation } from "@/lib/order-tracking";
import { ingredients, prices, settings, orders, orderItems, movements, finance, manualFinance } from "@/db/pg-schema";
import { eq, desc, and, gte, lt } from "drizzle-orm";
import { buildCustomerProfiles, buildMonthlyReport, currentMonth } from "@/domain/reporting";
import { validateAccompaniment, validateManualEntry, type ManualEntry } from "@/domain/management";
import { saveAccompaniment, addManualEntry, setProductFeatured } from "@/db/management";
import { canTransition, getStockShortages, InsufficientStockError, validateSelection, type Catalog, type Order, type Selection, type Status, statuses } from "@/domain/menu";

export async function getCatalog(): Promise<Catalog> {
  const db = getDb();
  const [items, tiers, fee] = await Promise.all([db.select().from(ingredients), db.select().from(prices), db.select().from(settings)]);
  return { ingredients: items.map(item => ({ ...item, active: Boolean(item.active), featured: Boolean(item.featured) })), prices: Object.fromEntries(tiers.map(p => [String(p.count), p.value])), deliveryFee: fee.find(setting => setting.key === "deliveryFee")?.value ?? null, storeOpen: fee.find(setting => setting.key === "storeOpen")?.value !== 0 };
}
function stringField(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) throw new Error(`Confira o campo ${label}.`);
  return value.trim();
}
export async function placeOrder(input: Record<string, unknown>) {
  const trackingSecret = getTrackingSecret();
  const idempotencyKey = stringField(input.key, "identificador", 16, 80);
  const fingerprint = JSON.stringify({ selection: input.selection, burgers: input.burgers, recipients: input.recipients, extras: input.extras, customer: input.customer, phone: input.phone, address: input.address, reference: input.reference, notes: input.notes, expectedTotal: input.expectedTotal, paymentMethod: input.paymentMethod, needsChange: input.needsChange, changeFor: input.changeFor });
  const db = getDb();
  const existing = await db.select().from(orders).where(eq(orders.idempotencyKey, idempotencyKey));
  if (existing[0]) { if (existing[0].fingerprint !== fingerprint) throw new Error("Este identificador já pertence a outro pedido. Recarregue a página."); return { ...orderConfirmation(existing[0], trackingSecret), orderId: existing[0].id }; }
  const paymentMethod = validatePaymentMethod(input.paymentMethod);
  const catalog = await getCatalog();
  if (!catalog.storeOpen) throw new StoreClosedError();
  if (Array.isArray(input.burgers)) validateBurgerRecipients(input.recipients, input.burgers.length, input.burgers.length > 1);
  const cart = input.burgers !== undefined ? validateCart(input.burgers, input.extras ?? {}, catalog, input.recipients) : null;
  const selection = cart?.selection ?? input.selection as Selection;
  const summary = cart ?? validateSelection(selection, catalog);
  if (catalog.deliveryFee === null) throw new Error("A taxa de entrega ainda precisa ser configurada pela hamburgueria.");
  const total = summary.subtotal + catalog.deliveryFee;
  const cashChange = validateCashChange(paymentMethod, input.needsChange, input.changeFor, total);
  if (input.expectedTotal !== total) throw new Error("Os preços foram atualizados. Revise o total antes de confirmar novamente.");
  const customer = stringField(input.customer, "nome", 2, 100), phone = stringField(input.phone, "telefone", 10, 20);
  if (!/^\d{10,11}$/.test(phone.replace(/\D/g, ""))) throw new Error("Informe telefone com DDD.");
  const address = stringField(input.address, "endereço", 8, 300), reference = stringField(input.reference, "referência", 2, 200);
  const notes = stringField(input.notes ?? "", "observações", 0, 500);
  const id = crypto.randomUUID(), code = id.slice(0, 6).toUpperCase(), createdAt = Date.now();
  const raw = getStore();
  try {
    await reserveOrder(raw, { id, idempotencyKey, fingerprint, code, customer, phone, address, reference, notes, paymentMethod, ...cashChange, subtotal: summary.subtotal, deliveryFee: catalog.deliveryFee, total, createdAt, ...(cart ? { burgers: JSON.stringify(cart.snapshots) } : {}) }, cart?.lines ?? catalog.ingredients.filter(item => selection[item.id]).map(item => ({ id: item.id, name: item.name, quantity: selection[item.id] })));
  } catch (error) {
    const duplicate = await db.select().from(orders).where(eq(orders.idempotencyKey, idempotencyKey));
    if (duplicate[0]?.fingerprint === fingerprint) return { ...orderConfirmation(duplicate[0], trackingSecret), orderId: duplicate[0].id };
    if (String(error).includes("POINT_STORE_CLOSED")) throw new StoreClosedError();
    const shortages = getStockShortages(selection, await getCatalog());
    if (shortages.length) throw new InsufficientStockError(shortages);
    console.error("[orders] reservation persistence failed");
    throw new Error("Não conseguimos confirmar seu pedido agora. Tente novamente em instantes.");
  }
  return { ...orderConfirmation({ id, code }, trackingSecret), orderId: id };
}
export async function getDashboard() {
  const db = getDb();
  const now = Date.now(), month = currentMonth(now);
  const [list, lines, receipts, manual, history, catalog, monthOrders] = await Promise.all([
    readBoardOrders(getStore()), db.select().from(orderItems),
    db.select({ orderId: finance.orderId, value: finance.value, createdAt: finance.createdAt, customer: orders.customer, phone: orders.phone, code: orders.code, address: orders.address, orderedAt: orders.createdAt }).from(finance).innerJoin(orders, eq(finance.orderId, orders.id)),
    db.select().from(manualFinance).orderBy(desc(manualFinance.occurredAt)),
    db.select().from(movements).orderBy(desc(movements.createdAt)).limit(30), getCatalog(),
    db.select({ id: orders.id, status: orders.status, createdAt: orders.createdAt }).from(orders).where(and(gte(orders.createdAt, month.start), lt(orders.createdAt, month.end))),
  ]);
  const manualEntries = manual as ManualEntry[];
  return { orders: list.map(o => ({ ...o, status: o.status as Status, burgers: JSON.parse(o.burgers), extras: lines.filter(l => l.orderId === o.id && catalog.ingredients.find(i => i.id === l.ingredientId)?.category === "Complementos").map(l => ({ name: l.name, quantity: l.quantity })), items: lines.filter(l => l.orderId === o.id).map(l => ({ name: l.name, quantity: l.quantity })) })) as Order[],
    finance: receipts.map(({ phone: _phone, address: _address, orderedAt: _orderedAt, ...receipt }) => receipt), manualFinance: manualEntries, movements: history, catalog,
    customers: buildCustomerProfiles(receipts),
    report: buildMonthlyReport(monthOrders, receipts, manualEntries, now) };
}
export async function updateStatus(id: string, next: Status) {
  if (!statuses.includes(next)) throw new Error("Status inválido.");
  const db = getDb(); const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order || !canTransition(order.status as Status, next)) throw new Error("Esta alteração de status não é permitida.");
  await getStore().prepare("UPDATE orders SET status=? WHERE id=? AND status=?").bind(next, id, order.status).run();
}
export async function updateCatalog(input: Record<string, unknown>) {
  const raw = getStore();
  const kind = input.kind;
  const value = input.value;
  if (kind === "store-status") {
    if (typeof value !== "boolean") throw new Error("Informe se a loja deve ficar aberta ou fechada.");
    const result = await raw.prepare("UPDATE settings SET value=? WHERE key='storeOpen'").bind(value ? 1 : 0).run();
    if (!result.meta.changes) throw new Error("Controle da loja ainda não configurado.");
    return;
  }
  if (kind === "featured") {
    if (typeof input.id !== "string" || typeof value !== "boolean") throw new Error("Informe o produto e se deve aparecer nos acompanhamentos.");
    await setProductFeatured(raw, input.id, value);
    return;
  }
  if (kind === "accompaniment") {
    if (typeof input.create !== "boolean") throw new Error("Operação de cadastro inválida.");
    await saveAccompaniment(raw, validateAccompaniment(input), input.create);
    return;
  }
  if (kind === "manual-finance") {
    await addManualEntry(raw, validateManualEntry(input));
    return;
  }
  if (kind === "availability") {
    if (typeof input.id !== "string" || !input.id || typeof value !== "boolean") throw new Error("Informe o ingrediente e a disponibilidade desejada.");
    const result = await raw.prepare("UPDATE ingredients SET active=? WHERE id=?").bind(value ? 1 : 0, input.id).run();
    if (!result.meta.changes) throw new Error("Ingrediente não encontrado.");
    return;
  }
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 1000000) throw new Error("Informe um valor válido, maior ou igual a zero.");
  if (kind === "stock") {
    const id = String(input.id);
    const reason = stringField(input.reason, "motivo do ajuste", 3, 200);
    await adjustIngredientStock(raw, id, value, reason);
  } else if (kind === "price") {
    const count = Number(input.id); if (!Number.isInteger(count) || count < 3 || count > 19) throw new Error("Faixa inválida.");
    await raw.prepare("INSERT INTO prices (count,value) VALUES (?,?) ON CONFLICT(count) DO UPDATE SET value=excluded.value").bind(count, value).run();
  } else if (kind === "delivery") {
    await raw.prepare("INSERT INTO settings (key,value) VALUES ('deliveryFee',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(value).run();
  } else if (kind === "extra") {
    await raw.prepare("UPDATE ingredients SET price=? WHERE id=? AND category='Complementos'").bind(value, String(input.id)).run();
  } else throw new Error("Operação inválida.");
}
