import Image from "next/image";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { brasilMoney, brasilProductLimit, type BrasilProduct } from "@/domain/brasil-cart";
export function BrasilProductCard({ product, quantity, onChange, onDetails, locked = false }: { product: BrasilProduct; quantity: number; locked?:boolean; onChange: (delta: number) => void; onDetails: () => void }) {
  return <article className={`br-product${quantity ? " has-selection" : ""}`} data-product-kind={product.category === "Batatas" ? "side" : "burger"}>
    <button type="button" className="br-product-photo" aria-label={`Ver ingredientes de ${product.name}`} onClick={onDetails}>
      <span className="br-product-category">{product.category === "Batatas" ? "PRA ACOMPANHAR" : product.category === "Artesanais" ? "ARTESANAL" : "CLÁSSICO"}</span>
      <Image src={product.image} width={1254} height={1254} sizes="(max-width: 600px) 88vw, (max-width: 1000px) 44vw, 360px" alt=""/>
      <span className="br-photo-more" aria-hidden="true"><ArrowUpRight size={19}/></span>
    </button>
    <div className="br-product-copy"><h3>{product.name}</h3><p>{product.ingredients}</p><div className="br-product-bottom"><strong>{brasilMoney(product.price)}</strong>
      {quantity ? <div className="br-quantity" role="group" aria-label={`Quantidade de ${product.name}`}><button type="button" aria-label={`Remover uma unidade de ${product.name}`} disabled={locked} onClick={() => onChange(-1)}><Minus size={16}/></button><output aria-label={`Quantidade de ${product.name}`}>{quantity}</output><button type="button" aria-label={`Adicionar uma unidade de ${product.name}`} disabled={locked || quantity >= brasilProductLimit(product)} onClick={() => onChange(1)}><Plus size={16}/></button></div> : <button type="button" className="br-add" disabled={locked || !brasilProductLimit(product)} aria-label={`Adicionar ${product.name} ao pedido`} onClick={() => onChange(1)}>{brasilProductLimit(product)?'Adicionar':'Indisponível'} <Plus size={17}/></button>}
    </div></div>
  </article>;
}

