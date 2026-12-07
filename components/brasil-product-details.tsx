import Image from "next/image";
import { ArrowRight, ArrowUpRight, Check, Minus, Plus, ShoppingBag, Star } from "lucide-react";
import { BrasilDialog } from "./brasil-dialog";
import { brasilMoney, type BrasilProduct } from "@/domain/brasil-cart";

type ProductDetailsProps = {
  product: BrasilProduct;
  quantity: number;
  limit: number;
  locked: boolean;
  storeOpen: boolean;
  onQuantity: (delta: number) => void;
  onAdd: () => void;
  onClose: () => void;
};

export function BrasilProductDetails({ product, quantity, limit, locked, storeOpen, onQuantity, onAdd, onClose }: ProductDetailsProps) {
  const isSide = product.category === "Batatas";
  const ingredients = product.ingredients.replace(/\.\s*$/, "").split(/[,;]\s*|\s+e\s+/).map(ingredient => ingredient.trim()).filter(Boolean);
  const unavailable = limit === 0;
  const status = locked ? "Confirme o envio anterior na sacola para adicionar mais itens." : !storeOpen ? "A loja está fechada para novos pedidos." : unavailable ? "Quantidade indisponível para adicionar no momento." : null;

  return <BrasilDialog titleId="br-product-title" label="Fechar detalhes do produto" className="bb-product-details" onClose={onClose}>
    <div className="bb-detail-art">
      <div className="bb-detail-light" aria-hidden="true"/>
      <div className="bb-detail-atmosphere" aria-hidden="true"><i/><i/><i/><i/><i/></div>
      <div className="bb-detail-art-heading" aria-hidden="true"><span>BRASIL BURGUER</span><span>O Brasil em cada mordida.</span></div>
      <span className="bb-detail-watermark" aria-hidden="true">{isSide ? "CROCANTE" : "DEU FOME?"}</span>
      <div className="bb-detail-orbit" aria-hidden="true"/>
      <div className="bb-detail-photo"><div className="bb-detail-steam" aria-hidden="true"><i/><i/><i/></div><Image src={product.image} width={1254} height={1254} sizes="(max-width: 700px) 95vw, 600px" alt={product.name} loading="eager"/></div>
      <div className="bb-detail-art-foot" aria-hidden="true"><span>{[0,1,2,3,4].map(star => <Star key={star} size={12} fill="currentColor"/>)}</span><span>{isSide ? "A companhia perfeita." : "Capricho em cada camada."}<ArrowUpRight size={18}/></span></div>
    </div>
    <div className="bb-detail-info">
      <div className="bb-detail-story">
        <span className="bb-detail-category"><span aria-hidden="true"/>{product.category}</span>
        <h2 id="br-product-title">{product.name}</h2>
        <div className="bb-detail-price"><strong>{brasilMoney(product.price)}</strong><span>por unidade</span></div>
        <section className="bb-detail-recipe" aria-labelledby="bb-detail-ingredients-title">
          <div className="bb-detail-recipe-heading"><h3 id="bb-detail-ingredients-title">O que vem no seu {isSide ? "acompanhamento" : "burger"}</h3><span aria-hidden="true"/></div>
          <ul className="bb-detail-ingredients" role="list" aria-label="Ingredientes">{ingredients.map((ingredient, index) => <li key={`${index}-${ingredient}`}><span aria-hidden="true"><Check size={11} strokeWidth={2.5}/></span><span>{ingredient}</span></li>)}</ul>
        </section>
      </div>
      <div className="bb-detail-order">
        {status ? <p className="bb-detail-status" role="status">{status}</p> : null}
        <div className="bb-detail-actions">
          <div className="bb-detail-quantity-wrap"><span>Quantidade</span>
          <div className="bb-detail-quantity" role="group" aria-label="Quantidade para adicionar">
            <button type="button" aria-label="Diminuir quantidade" disabled={locked || quantity <= 1} onClick={() => onQuantity(-1)}><Minus size={17}/></button>
            <output aria-live="polite">{quantity}</output>
            <button type="button" aria-label="Aumentar quantidade" disabled={locked || quantity >= limit} onClick={() => onQuantity(1)}><Plus size={17}/></button>
          </div>
          </div>
          <div className="bb-detail-total" id="bb-detail-total"><span>Total dos itens</span><strong aria-live="polite">{brasilMoney(product.price * quantity)}</strong></div>
        </div>
        <button type="button" className="bb-detail-add" aria-describedby="bb-detail-total" disabled={locked || !storeOpen || unavailable} onClick={onAdd}><ShoppingBag size={19} aria-hidden="true"/><span>Adicionar à sacola</span><span className="bb-detail-add-arrow" aria-hidden="true"><ArrowRight size={19}/></span></button>
      </div>
    </div>
  </BrasilDialog>;
}
