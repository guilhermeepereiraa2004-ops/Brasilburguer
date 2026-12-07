import type { BrasilProduct } from './brasil-cart.ts';
import { BrasilOrderError, type BrasilOrder, type OrderStatus } from './brasil-checkout.ts';

export type StockMovement = { id: string; productId: string; delta: number; reason: string; createdAt: string };
export type FinanceEntry = { id: string; type: 'income' | 'expense'; description: string; value: number; date: string; createdAt: string };
export type BrasilDashboard = { orders: BrasilOrder[]; products: BrasilProduct[]; deliveryFee: number; storeOpen: boolean; movements: StockMovement[]; finance: FinanceEntry[] };
export const nextOrderStatus: Partial<Record<OrderStatus, OrderStatus>> = { received: 'preparing', preparing: 'delivering', delivering: 'completed' };
export const businessDay = (time = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bahia', year: 'numeric', month: '2-digit', day: '2-digit' }).format(time);
export const normalizeSearch = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
export const normalizePhone = (value: string) => value.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
export const orderDate = (value: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Bahia', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export function adminText(value: unknown, label: string, max: number, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw new BrasilOrderError(`Confira ${label}.`);
  return value.trim();
}
export function adminInteger(value: unknown, label: string, min = 0, max = 1_000_000) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw new BrasilOrderError(`Confira ${label}.`);
  return value;
}
export function validateProduct(input: Record<string, unknown>): BrasilProduct {
  const id = adminText(input.id, 'o código do produto', 80);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new BrasilOrderError('Use apenas letras minúsculas, números e hífens no código.');
  if (!['Clássicos', 'Artesanais', 'Batatas', 'Bebidas', 'Combos'].includes(String(input.category))) throw new BrasilOrderError('Escolha a categoria.');
  const image = adminText(input.image, 'a foto', 200);
  if (!/^\/brasil-burguer\/produtos\/[a-z0-9-]+\.(png|webp)$/.test(image)) throw new BrasilOrderError('Escolha uma foto local do cardápio.');
  if (typeof input.active !== 'boolean') throw new BrasilOrderError('Confira a disponibilidade.');
  return { id, name: adminText(input.name, 'o nome', 100, 2), category: String(input.category), ingredients: adminText(input.ingredients, 'a descrição', 500, 3), image, price: adminInteger(input.price, 'o preço', 1), active: input.active, stock: input.stock === null ? null : adminInteger(input.stock, 'o saldo'), lowStock: adminInteger(input.lowStock, 'o alerta de estoque'), maxQty: adminInteger(input.maxQty, 'o limite por pedido', 1, 99) };
}
export function customerProfiles(orders: BrasilOrder[]) {
  const profiles = new Map<string, { id: string; name: string; phone: string; address: string; orders: BrasilOrder[]; spent: number }>();
  for (const order of orders.filter(o => o.status === 'completed').sort((a,b) => b.createdAt.localeCompare(a.createdAt))) {
    const id = normalizePhone(order.customer.phone), c = order.customer;
    const profile = profiles.get(id) ?? { id, name: c.name, phone: c.phone, address: `${c.street}, ${c.number} · ${c.neighborhood} · ${c.city}`, orders: [], spent: 0 };
    profile.orders.push(order); profile.spent += order.total; profiles.set(id, profile);
  }
  return [...profiles.values()].sort((a,b) => b.spent - a.spent);
}
export function financeRows(orders: BrasilOrder[], entries: FinanceEntry[]) {
  return [...orders.filter(o => o.status === 'completed').map(o => ({ id: o.id, date: businessDay(new Date(o.completedAt ?? o.updatedAt)), description: `BB-${String(o.number).padStart(4,'0')} · ${o.customer.name}`, type: 'income' as const, value: o.total, origin: 'Venda concluída' })), ...entries.map(e => ({ ...e, origin: 'Lançamento manual' }))].sort((a,b) => b.date.localeCompare(a.date));
}
export function periodIncludes(date: string, period: string, today = businessDay()) {
  if (period === 'all') return true;
  if (period === 'today') return date === today;
  if (period === 'week') { const start = new Date(`${today}T12:00:00-03:00`); start.setUTCDate(start.getUTCDate()-6); return date >= businessDay(start) && date <= today; }
  return date.slice(0,7) === today.slice(0,7);
}
export function dashboardReport(data: BrasilDashboard, today = businessDay()) {
  const rows = financeRows(data.orders, data.finance).filter(row => periodIncludes(row.date, 'month', today));
  const income = rows.filter(r => r.type === 'income').reduce((s,r) => s+r.value,0), expenses = rows.filter(r => r.type === 'expense').reduce((s,r) => s+r.value,0);
  const sales = data.orders.filter(o => o.status === 'completed' && periodIncludes(businessDay(new Date(o.completedAt ?? o.updatedAt)), 'month', today));
  const received = data.orders.filter(o => o.status !== 'cancelled' && periodIncludes(businessDay(new Date(o.createdAt)), 'month', today));
  const weekdays = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(label => ({ label, count: 0 }));
  received.forEach(o => weekdays[new Date(`${businessDay(new Date(o.createdAt))}T12:00:00-03:00`).getUTCDay()].count++);
  return { income, expenses, balance: income-expenses, average: sales.length ? Math.round(sales.reduce((s,o) => s+o.total,0)/sales.length) : 0, count: received.length, completed: sales.length, weekdays, top: customerProfiles(sales)[0] };
}
