"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { BrasilDialog } from "./brasil-dialog";
import { BrasilCheckoutForm } from "./brasil-checkout-form";
import { brasilMoney, brasilProductLimit, type BrasilCartLine } from "@/domain/brasil-cart";
import { orderNumber, parseBrasilAmount, paymentLabels, validateCheckout, type BrasilCheckout, type BrasilOrder, type CheckoutErrors } from "@/domain/brasil-checkout";
import { BrasilSendError, postBrasilMutation, type BrasilSubmission, type OrderDraft } from '@/domain/brasil-submission';
import "@/app/brasil-checkout.css";

type Stage = "bag" | "checkout" | "review";
export function BrasilBag({ lines, notes, onNotes, checkout, onCheckout, onPlaced, onChange, onRemove, onClose, storeOpen, submission, onPending }: {
  lines: BrasilCartLine[]; notes: string; onNotes: (value: string) => void; checkout: BrasilCheckout; onCheckout: (value: BrasilCheckout) => void; onPlaced: () => void;
  onChange: (id: string, delta: number) => void; onRemove: (id: string) => void; onClose: () => void; storeOpen: boolean;
  submission:BrasilSubmission<OrderDraft,BrasilOrder>; onPending:(value:boolean)=>void;
}) {
  const [stage, setStage] = useState<Stage>("bag"), [deliveryFee, setDeliveryFee] = useState<number | null>(null), [settingsAttempt, setSettingsAttempt] = useState(0);
  const reviewedPrices = useRef<Record<string,number>>({});
  const [errors, setErrors] = useState<CheckoutErrors>({}), [error, setError] = useState(""), [sending, setSending] = useState(false), [receipt, setReceipt] = useState<BrasilOrder | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), formArea = useRef<HTMLDivElement>(null), submitting = useRef(false);
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0), quantity = lines.reduce((sum, line) => sum + line.quantity, 0), total = subtotal + (deliveryFee ?? 0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/brasil/settings", { cache: "no-store", signal: controller.signal }).then(async response => { const data = await response.json() as { deliveryFee: number; storeOpen: boolean; error?: string }; if (!response.ok) throw new Error(data.error); return data; })
      .then(data => { if (!controller.signal.aborted) { setDeliveryFee(data.deliveryFee); setError(''); } })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Não foi possível consultar a entrega."); });
    return () => controller.abort();
  }, [settingsAttempt]);
  useEffect(() => { if (storeOpen) setError(current => current === 'A loja está fechada para novos pedidos no momento.' ? '' : current); }, [storeOpen]);
  useEffect(() => { formArea.current?.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true }); }, [stage, receipt]);
  function updateCheckout(value: BrasilCheckout) { onCheckout(value); setErrors({}); setError(""); }
  function reviewOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const nextErrors = validateCheckout(checkout, total); setErrors(nextErrors);
    if (Object.keys(nextErrors).length) { setError("Confira os campos destacados."); document.getElementById(`bb-checkout-${Object.keys(nextErrors)[0]}`)?.focus(); return; }
    reviewedPrices.current=Object.fromEntries(lines.map(line=>[line.product.id,line.product.price]));
    setError(""); setStage("review");
  }
  async function placeOrder() {
    if (submitting.current || (!submission.pending && (deliveryFee === null || !storeOpen))) return;
    const nextErrors = submission.pending ? {} : validateCheckout(checkout, total);
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); setStage("checkout"); return; }
    submitting.current = true; setSending(true); setError("");onPending(true);
    try {
      const order=await submission.send({cart:Object.fromEntries(lines.map(line=>[line.product.id,line.quantity])),checkout,notes,expectedDeliveryFee:deliveryFee!,expectedPrices:reviewedPrices.current,items:lines.map(line=>({id:line.product.id,name:line.product.name,quantity:line.quantity,total:line.total})),total},async({id,input})=>{
        const {items:_,total:__,...body}=input;
        const data=await postBrasilMutation<{order:BrasilOrder}>('/api/brasil/orders',{...body,requestId:id});
        if(!data.order?.id||data.order.requestId!==id)throw new Error('Resposta do pedido não confirmada.');
        return data.order;
      });
      setReceipt(order); onPlaced();
    } catch (reason) {
      if(reason instanceof BrasilSendError){if(typeof reason.deliveryFee==='number')setDeliveryFee(reason.deliveryFee);setErrors(reason.fields);setStage('checkout');setError(reason.message);}
      else setError('Não conseguimos confirmar a resposta da loja. Confirme o envio anterior para evitar um pedido duplicado.');
    }
    finally { submitting.current = false; setSending(false);onPending(Boolean(submission.pending)); }
  }
  const pending=submission.pending;
  const title = receipt ? "Pedido recebido!" : pending ? 'Confirmar envio.' : stage === "bag" ? "Sua sacola." : stage === "checkout" ? "Entrega e pagamento." : "Confira seu pedido.";
  return <BrasilDialog className="br-bag bb-order-flow" titleId="br-bag-title" label="Fechar seu pedido" onClose={onClose} closeDisabled={sending}>
    <header className="br-bag-heading"><span className="br-kicker">BRASIL BURGUER</span><h2 ref={heading} tabIndex={-1} id="br-bag-title">{title}</h2>
      <p>{receipt ? `${orderNumber(receipt.number)} · Seu pedido chegou à loja.` : quantity ? `${quantity} ${quantity === 1 ? "item escolhido" : "itens escolhidos"} do nosso cardápio.` : "Escolha seus favoritos para começar."}</p>
      {!receipt && !pending && lines.length ? <ol className="bb-order-steps">{([ ["bag", "Sacola"], ["checkout", "Entrega e pagamento"], ["review", "Revisão"] ] as const).map(([value, label], index) => <li key={value} aria-current={stage === value ? "step" : undefined}><b>{index + 1}</b>{label}</li>)}</ol> : null}
    </header>
    {receipt ? <><div className="br-bag-content bb-receipt"><span className="bb-receipt-check"><Check size={32}/></span><h3>{orderNumber(receipt.number)}</h3><p>Pedido recebido pela Brasil Burguer.</p>
      <ul className="bb-review-items">{receipt.items.map(item => <li key={item.id}><span>{item.quantity}× {item.name}</span><strong>{brasilMoney(item.total)}</strong></li>)}</ul>
      <div className="bb-review-card"><h3>Entrega para {receipt.customer.name}</h3><p>{receipt.customer.street}, {receipt.customer.number} · {receipt.customer.neighborhood}<br/>{receipt.customer.city}{receipt.customer.complement ? ` · ${receipt.customer.complement}` : ""}</p><p>Referência: {receipt.customer.reference}</p><p>Telefone: {receipt.customer.phone}</p></div>
      <div className="bb-review-card"><h3>{paymentLabels[receipt.payment.method]}</h3>{receipt.payment.cashReceived !== null ? <p>Dinheiro: {brasilMoney(receipt.payment.cashReceived)} · Troco: <strong>{brasilMoney(receipt.payment.change!)}</strong></p> : receipt.payment.method === "cash" ? <p>Sem necessidade de troco.</p> : null}</div>
    </div><footer className="br-bag-footer"><div><span>Total com entrega</span><strong>{brasilMoney(receipt.total)}</strong></div><button type="button" className="button primary" onClick={onClose}>Voltar ao cardápio <ArrowRight size={18}/></button></footer></> : pending ? <><div className="br-bag-content bb-order-content"><p className="bb-order-error" role="status">{sending?"Confirmando o envio com a loja…":error||"Há um envio anterior aguardando confirmação. Os itens e dados desse envio estão preservados."}</p><ul className="bb-review-items">{pending.input.items.map(item=><li key={item.id}><span>{item.quantity}× {item.name}</span><strong>{brasilMoney(item.total)}</strong></li>)}</ul><div className="bb-review-card"><h3>{pending.input.checkout.name}</h3><p>{pending.input.checkout.street}, {pending.input.checkout.number} · {pending.input.checkout.neighborhood}</p><p>{paymentLabels[pending.input.checkout.payment as keyof typeof paymentLabels]}</p></div></div><footer className="br-bag-footer"><div><span>Total do envio anterior</span><strong>{brasilMoney(pending.input.total)}</strong></div><button type="button" className="button primary" disabled={sending} onClick={()=>void placeOrder()}>{sending?"Confirmando…":"Confirmar envio anterior"}<ArrowRight size={18}/></button></footer></> : lines.length ? <>
      <div ref={formArea} className="br-bag-content bb-order-content">
        {!storeOpen ? <div className="bb-order-error" role="status">A loja está fechada para novos pedidos no momento.</div> : null}
        {error ? <div className="bb-order-error" role="alert">{error}{deliveryFee === null ? <button type="button" onClick={() => setSettingsAttempt(value => value + 1)}>Tentar novamente</button> : null}</div> : null}
        {stage !== "bag" ? <button type="button" className="bb-order-back" disabled={sending} onClick={() => { setError(""); setStage(stage === "review" ? "checkout" : "bag"); }}><ArrowLeft size={16}/>{stage === "review" ? "Editar dados" : "Voltar à sacola"}</button> : null}
        {stage === "bag" ? <><ul className="br-bag-lines">{lines.map(({ product, quantity, total: lineTotal }) => <li key={product.id}>
          <div className="br-bag-photo"><Image src={product.image} width={1254} height={1254} sizes="110px" alt={product.name}/></div>
          <div className="br-bag-line-copy"><h3>{product.name}</h3><span>{brasilMoney(product.price)} por unidade</span><strong>{brasilMoney(lineTotal)}</strong><div className="br-quantity" role="group" aria-label={`Quantidade de ${product.name} no pedido`}><button type="button" aria-label={`Diminuir ${product.name} no pedido`} onClick={() => onChange(product.id, -1)}><Minus size={15}/></button><output>{quantity}</output><button type="button" aria-label={`Aumentar ${product.name} no pedido`} disabled={quantity >= brasilProductLimit(product) || !storeOpen} onClick={() => onChange(product.id, 1)}><Plus size={15}/></button></div></div>
          <button type="button" className="br-remove" aria-label={`Retirar ${product.name} do pedido`} onClick={() => onRemove(product.id)}><Trash2 size={17}/></button>
        </li>)}</ul><label className="br-notes" htmlFor="br-order-notes">Observação do pedido (opcional)<textarea id="br-order-notes" maxLength={500} rows={3} value={notes} placeholder="Algum detalhe para a loja?" onChange={event => onNotes(event.target.value)}/></label>
          <button type="button" className="br-continue-shopping" onClick={onClose}>Escolher mais itens <ArrowRight size={16}/></button></> : stage === "checkout" ? <BrasilCheckoutForm checkout={checkout} onChange={updateCheckout} errors={errors} total={total} onSubmit={reviewOrder}/> : <>
          <section className="bb-review-card"><div className="bb-review-heading"><h3>Itens da sacola</h3><button type="button" disabled={sending} onClick={() => setStage("bag")}>Editar itens</button></div><ul className="bb-review-items">{lines.map(line => <li key={line.product.id}><span>{line.quantity}× {line.product.name}</span><strong>{brasilMoney(line.total)}</strong></li>)}</ul>{notes.trim() ? <p>Observação: {notes.trim()}</p> : null}</section>
          <section className="bb-review-card"><h3>{checkout.name}</h3><p>{checkout.phone}</p><p>{checkout.street}, {checkout.number} · {checkout.neighborhood}<br/>{checkout.city}{checkout.complement ? ` · ${checkout.complement}` : ""}</p><p><b>Referência:</b> {checkout.reference}</p></section>
          <section className="bb-review-card"><h3>{paymentLabels[checkout.payment as keyof typeof paymentLabels]}</h3>{checkout.payment === "cash" ? checkout.needsChange === "yes" ? <p>Dinheiro: {brasilMoney(parseBrasilAmount(checkout.cashAmount)!)}<br/><b>Troco: {brasilMoney(parseBrasilAmount(checkout.cashAmount)! - total)}</b></p> : <p>Não precisa de troco.</p> : null}</section>
        </>}
      </div>
      <footer className="br-bag-footer bb-checkout-totals"><div><span>Produtos</span><b>{brasilMoney(subtotal)}</b></div><div><span>Entrega</span><b>{deliveryFee === null ? "Consultando…" : brasilMoney(deliveryFee)}</b></div><div className="bb-order-total"><span>Total</span><strong>{deliveryFee === null ? "—" : brasilMoney(total)}</strong></div>
        {stage === "checkout" ? <button key="review" form="bb-checkout-form" type="submit" className="button primary" disabled={deliveryFee === null || !storeOpen}>Revisar pedido <ArrowRight size={18}/></button> : <button key="continue" type="button" className="button primary" disabled={sending || deliveryFee === null || !storeOpen} onClick={event => { event.preventDefault(); if (stage === "bag") setStage("checkout"); else void placeOrder(); }}>{sending ? "Enviando pedido…" : stage === "bag" ? "Continuar pedido" : "Enviar pedido"}<ArrowRight size={18}/></button>}
      </footer>
    </> : <div className="br-bag-empty"><ShoppingBag size={58} strokeWidth={1.1}/><h3>Sua sacola está vazia.</h3><p>Escolha um hambúrguer ou uma batata do cardápio.</p><button type="button" className="button primary" onClick={onClose}>Explorar o cardápio <ArrowRight size={18}/></button></div>}
  </BrasilDialog>;
}



