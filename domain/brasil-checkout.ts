import type { BrasilProduct } from "./brasil-cart.ts";

export const paymentLabels = { credit: "Crédito", debit: "Débito", pix: "Pix", cash: "Dinheiro" } as const;
export type PaymentMethod = keyof typeof paymentLabels;
export type BrasilCheckout = {
  name: string; phone: string; street: string; number: string; neighborhood: string; city: string;
  complement: string; reference: string; payment: PaymentMethod | ""; needsChange: "yes" | "no" | ""; cashAmount: string;
};
export type CheckoutErrors = Partial<Record<keyof BrasilCheckout, string>>;
export const emptyCheckout = (): BrasilCheckout => ({ name: "", phone: "", street: "", number: "", neighborhood: "", city: "", complement: "", reference: "", payment: "", needsChange: "", cashAmount: "" });
export const orderStatusLabels = { received: "Recebido", preparing: "Em preparo", delivering: "Saiu para entrega", completed: "Concluído", cancelled: "Cancelado" } as const;
export type OrderStatus = keyof typeof orderStatusLabels;
export type BrasilOrder = {
  id: string; requestId: string; number: number; createdAt: string; updatedAt: string; completedAt?: string; status: OrderStatus;
  items: { id: string; name: string; quantity: number; unitPrice: number; total: number }[];
  customer: Pick<BrasilCheckout, "name" | "phone" | "street" | "number" | "neighborhood" | "city" | "complement" | "reference">;
  payment: { method: PaymentMethod; needsChange: boolean; cashReceived: number | null; change: number | null };
  notes: string; subtotal: number; deliveryFee: number; total: number; reservedStock?: string[];
};
export const orderNumber = (number: number) => `BB-${String(number).padStart(4, "0")}`;

/** Parse Brazilian currency as integer centavos; never round partial centavos. */
export function parseBrasilAmount(input: string): number | null {
  let value = input.trim();
  if (/^\d+\.\d{1,2}$/.test(value)) value = value.replace(".", ",");
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.replaceAll(".", "").split(",");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount >= 0 && amount <= 99_999_999 ? amount : null;
}
export function validateCheckout(checkout: BrasilCheckout, total: number): CheckoutErrors {
  const errors: CheckoutErrors = {};
  const bounds: [keyof BrasilCheckout, number, number, string][] = [
    ["name", 3, 100, "Informe seu nome."], ["street", 2, 120, "Informe a rua ou avenida."],
    ["number", 1, 20, "Informe o número ou S/N."], ["neighborhood", 2, 80, "Informe o bairro."],
    ["city", 2, 80, "Informe a cidade."], ["reference", 3, 180, "Informe uma referência para a entrega."],
  ];
  for (const [field, min, max, message] of bounds) {
    const length = checkout[field].trim().length;
    if (length < min || length > max) errors[field] = message;
  }
  const phone = checkout.phone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (!/^\d{10,11}$/.test(phone) || /^(\d)\1+$/.test(phone)) errors.phone = "Informe um telefone com DDD.";
  if (checkout.complement.trim().length > 100) errors.complement = "Use até 100 caracteres.";
  if (!Object.hasOwn(paymentLabels, checkout.payment)) errors.payment = "Escolha a forma de pagamento.";
  if (checkout.payment === "cash") {
    if (checkout.needsChange !== "yes" && checkout.needsChange !== "no") errors.needsChange = "Informe se precisa de troco.";
    if (checkout.needsChange === "yes") {
      const cash = parseBrasilAmount(checkout.cashAmount);
      if (cash === null) errors.cashAmount = "Informe um valor válido para o dinheiro.";
      else if (cash < total) errors.cashAmount = "O valor precisa cobrir o total com a entrega.";
    }
  }
  return errors;
}
export class BrasilOrderError extends Error {
  status: number; fields: CheckoutErrors; deliveryFee?: number;
  constructor(message: string, status = 400, fields: CheckoutErrors = {}, deliveryFee?: number) {
    super(message); this.status = status; this.fields = fields; this.deliveryFee = deliveryFee;
  }
}
export function prepareBrasilOrder(input: unknown, products: readonly BrasilProduct[], deliveryFee: number) {
  if (!input || typeof input !== "object") throw new BrasilOrderError("Pedido inválido.");
  const value = input as Record<string, unknown>;
  if (typeof value.requestId !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value.requestId)) throw new BrasilOrderError("Reabra a revisão do pedido e tente novamente.");
  if (!value.cart || typeof value.cart !== "object" || Array.isArray(value.cart)) throw new BrasilOrderError("Sua sacola está vazia.");
  const entries = Object.entries(value.cart);
  if (!entries.length || entries.length > products.length) throw new BrasilOrderError("Escolha os itens do pedido.");
  const items = entries.map(([id, quantity]) => {
    const product = products.find(item => item.id === id);
    if (!product || typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) throw new BrasilOrderError("Confira os itens e quantidades da sacola.");
    return { id, name: product.name, quantity, unitPrice: product.price, total: product.price * quantity };
  });
  if (value.expectedDeliveryFee !== deliveryFee) throw new BrasilOrderError("A taxa de entrega mudou. Confira o novo total antes de enviar.", 409, {}, deliveryFee);
  if (!value.checkout || typeof value.checkout !== "object") throw new BrasilOrderError("Preencha os dados de entrega.");
  const rawCheckout = value.checkout as Record<string, unknown>, checkout = emptyCheckout();
  for (const key of Object.keys(checkout) as (keyof BrasilCheckout)[]) {
    if (typeof rawCheckout[key] !== "string" || rawCheckout[key].length > 500) throw new BrasilOrderError("Confira os dados de entrega e pagamento.");
    (checkout as Record<string, string>)[key] = rawCheckout[key].trim();
  }
  const subtotal = items.reduce((sum, item) => sum + item.total, 0), total = subtotal + deliveryFee;
  const errors = validateCheckout(checkout, total);
  if (Object.keys(errors).length) throw new BrasilOrderError("Confira os campos destacados.", 400, errors);
  if (typeof value.notes !== "string" || value.notes.length > 500) throw new BrasilOrderError("A observação deve ter até 500 caracteres.");
  const { name, phone, street, number, neighborhood, city, complement, reference } = checkout;
  const needsChange = checkout.payment === "cash" && checkout.needsChange === "yes";
  const cashReceived = needsChange ? parseBrasilAmount(checkout.cashAmount)! : null;
  return {
    requestId: value.requestId, items, customer: { name, phone, street, number, neighborhood, city, complement, reference },
    payment: { method: checkout.payment as PaymentMethod, needsChange, cashReceived, change: cashReceived === null ? null : cashReceived - total },
    notes: value.notes.trim(), subtotal, deliveryFee, total,
  };
}
