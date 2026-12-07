export type BrasilProduct = { id: string; name: string; category: string; price: number; ingredients: string; image: string; active?: boolean; stock?: number | null; lowStock?: number; maxQty?: number };
export const brasilProductLimit = (product: BrasilProduct) => product.active === false ? 0 : Math.min(product.maxQty ?? 99, product.stock ?? 99);
export const brasilRemaining = (product:BrasilProduct, inCart:number) => Math.max(0,brasilProductLimit(product)-inCart);
export type BrasilCart = Record<string, number>;
export type BrasilCartLine = { product: BrasilProduct; quantity: number; total: number };
export const brasilMoney = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value / 100);
export function changeBrasilQuantity(cart: BrasilCart, id: string, delta: number): BrasilCart {
  if (!Number.isSafeInteger(delta)) return cart;
  const next = { ...cart }, quantity = Math.max(0, Math.min(99, (cart[id] || 0) + delta));
  if (quantity) next[id] = quantity; else delete next[id];
  return next;
}
export function brasilCartLines(cart: BrasilCart, products: readonly BrasilProduct[]): BrasilCartLine[] {
  return products.flatMap(product => {
    const quantity = cart[product.id];
    return Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 99 ? [{ product, quantity, total: product.price * quantity }] : [];
  });
}
export function brasilOrderText(lines: BrasilCartLine[], notes: string) {
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  return ["Meu pedido — Brasil Burguer", "", ...lines.map(({ product, quantity, total }) => `${quantity}× ${product.name} — ${brasilMoney(total)}`), "", `Subtotal dos produtos: ${brasilMoney(subtotal)}`, "Entrega e disponibilidade: a confirmar com a hamburgueria.", ...(notes.trim() ? ["", `Observações: ${notes.trim()}`] : [])].join("\n");
}
