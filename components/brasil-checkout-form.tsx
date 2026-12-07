"use client";
import type { FormEvent } from "react";
import { brasilMoney } from "@/domain/brasil-cart";
import { parseBrasilAmount, paymentLabels, type BrasilCheckout, type CheckoutErrors, type PaymentMethod } from "@/domain/brasil-checkout";

const fields = [
  { key: "name", label: "Nome completo", autoComplete: "name", max: 100, wide: true },
  { key: "phone", label: "Telefone com DDD", autoComplete: "tel", max: 20, type: "tel", placeholder: "(77) 99999-9999" },
  { key: "street", label: "Rua ou avenida", autoComplete: "address-line1", max: 120, wide: true },
  { key: "number", label: "Número", max: 20, placeholder: "Número ou S/N" },
  { key: "neighborhood", label: "Bairro", autoComplete: "address-level3", max: 80 },
  { key: "city", label: "Cidade", autoComplete: "address-level2", max: 80 },
  { key: "complement", label: "Complemento (opcional)", autoComplete: "address-line2", max: 100 },
  { key: "reference", label: "Ponto de referência", max: 180, wide: true, placeholder: "Ex.: ao lado da padaria, portão azul" },
] as const;
export function BrasilCheckoutForm({ checkout, onChange, errors, total, onSubmit }: {
  checkout: BrasilCheckout; onChange: (value: BrasilCheckout) => void; errors: CheckoutErrors; total: number; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const cash = parseBrasilAmount(checkout.cashAmount), change = cash === null ? null : cash - total;
  return <form id="bb-checkout-form" className="bb-checkout-form" noValidate onSubmit={onSubmit}>
    <section className="bb-checkout-section"><span className="br-kicker">ENTREGA</span><h3>Onde vamos entregar?</h3><div className="bb-checkout-fields">
      {fields.map(field => <label className={"wide" in field && field.wide ? "is-wide" : ""} key={field.key} htmlFor={`bb-checkout-${field.key}`}>
        <span>{field.label}</span><input id={`bb-checkout-${field.key}`} name={field.key} type={"type" in field ? field.type : "text"}
          autoComplete={"autoComplete" in field ? field.autoComplete : "off"} maxLength={field.max} required={field.key !== "complement"}
          placeholder={"placeholder" in field ? field.placeholder : undefined} value={checkout[field.key]} aria-invalid={Boolean(errors[field.key])}
          aria-describedby={errors[field.key] ? `bb-error-${field.key}` : undefined} onChange={event => onChange({ ...checkout, [field.key]: event.target.value })}/>
        {errors[field.key] ? <small className="bb-field-error" id={`bb-error-${field.key}`}>{errors[field.key]}</small> : null}
      </label>)}
    </div></section>
    <section className="bb-checkout-section"><span className="br-kicker">PAGAMENTO</span><fieldset className="bb-payment-fieldset"><legend>Como você vai pagar?</legend>
      <div className="bb-payment-options">{(Object.entries(paymentLabels) as [PaymentMethod, string][]).map(([method, label], index) => <label className={checkout.payment === method ? "is-selected" : ""} key={method}>
        <input id={index === 0 ? "bb-checkout-payment" : undefined} type="radio" name="payment" value={method} checked={checkout.payment === method} aria-describedby={errors.payment ? "bb-error-payment" : undefined}
          onChange={() => onChange({ ...checkout, payment: method, needsChange: "", cashAmount: "" })}/><span>{label}</span>
      </label>)}</div>{errors.payment ? <small className="bb-field-error" id="bb-error-payment">{errors.payment}</small> : null}
    </fieldset>
    {checkout.payment === "cash" ? <div className="bb-cash-fields"><fieldset><legend>Vai precisar de troco?</legend><div className="bb-change-options">
      {([ ["no", "Não preciso"], ["yes", "Sim, preciso"] ] as const).map(([value, label], index) => <label key={value}><input id={index === 0 ? "bb-checkout-needsChange" : undefined} type="radio" name="needsChange" checked={checkout.needsChange === value}
        aria-describedby={errors.needsChange ? "bb-error-needsChange" : undefined} onChange={() => onChange({ ...checkout, needsChange: value, cashAmount: "" })}/>{label}</label>)}
      </div>{errors.needsChange ? <small className="bb-field-error" id="bb-error-needsChange">{errors.needsChange}</small> : null}</fieldset>
      {checkout.needsChange === "yes" ? <label className="bb-cash-amount" htmlFor="bb-checkout-cashAmount"><span>Vai pagar com quanto?</span><div><b>R$</b><input id="bb-checkout-cashAmount" type="text" inputMode="decimal" maxLength={16} placeholder="Ex.: 50,00" value={checkout.cashAmount}
        aria-invalid={Boolean(errors.cashAmount)} aria-describedby="bb-cash-feedback" onChange={event => onChange({ ...checkout, cashAmount: event.target.value })}/></div>
        <small id="bb-cash-feedback" className={errors.cashAmount || (change !== null && change < 0) ? "bb-field-error" : "bb-cash-feedback"} aria-live="polite">
          {errors.cashAmount || (change !== null ? change >= 0 ? `Seu troco: ${brasilMoney(change)}` : `O dinheiro precisa cobrir o total de ${brasilMoney(total)}.` : "Informe o valor em dinheiro que vai entregar.")}
        </small></label> : null}
    </div> : null}</section>
  </form>;
}
