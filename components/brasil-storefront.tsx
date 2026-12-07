"use client";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, GlassWater, Search, ShoppingBag, X } from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { BrandIntro } from "./brand-intro";
import { InstallApp } from "./install-app";
import { BrasilHero, BrasilCategories } from "./brasil-hero";
import { BrasilSides } from "./brasil-sides";
import { BrasilLoader } from "./brasil-loader";
import type { IntroFont } from "./intro-fonts";
import { BrasilProductCard } from "./brasil-product-card";
import { BrasilProductDetails } from "./brasil-product-details";
import { BrasilBag } from "./brasil-bag";
import { brasilCartLines, brasilMoney, brasilProductLimit, brasilRemaining, changeBrasilQuantity, type BrasilCart, type BrasilProduct } from "@/domain/brasil-cart";
import menu from "@/data/brasil-menu.json";
import { emptyCheckout, type BrasilOrder } from "@/domain/brasil-checkout";
import { createBrasilSubmission, type OrderDraft } from '@/domain/brasil-submission';
import "@/app/storefront.css";
import "@/app/brasil-burguer.css";
import "@/app/brasil-identity.css";
import "@/app/brasil-hero-polish.css";
import "@/app/brasil-hero-cinematic.css";
import "@/app/brasil-navbar.css";
import "@/app/brasil-menu-refinement.css";
import "@/app/brasil-wide.css";
import "@/app/brasil-product-details.css";


const searchable = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function BrasilStorefront({ introPreview = false, introFont = "anton" }: { introPreview?: boolean; introFont?: IntroFont }) {
  const [products,setProducts] = useState<BrasilProduct[]>(menu), [storeOpen,setStoreOpen] = useState(true);
  const heroProduct = products.find(product => product.id === 'rio-de-janeiro-duplo') ?? menu.find(product => product.id === 'rio-de-janeiro-duplo')!;
  const categories = ['Todos', ...new Set(products.map(p => p.category))];
  useEffect(() => { const controller = new AbortController(); let pending = false;
    async function refresh() { if(pending)return;pending=true;try { const response=await fetch('/api/catalog',{cache:'no-store',signal:controller.signal}); if(!response.ok)return;const data=await response.json() as {products:BrasilProduct[];orderingEnabled:boolean}; if(!controller.signal.aborted){setProducts(data.products);setStoreOpen(data.orderingEnabled);} } catch {} finally { pending=false; } }
    void refresh();const timer=setInterval(()=>void refresh(),5000);const focus=()=>void refresh();window.addEventListener('focus',focus);return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',focus);};
  },[]);
  const [category, setCategory] = useState("Todos"), [search, setSearch] = useState("");
  const [cart, setCart] = useState<BrasilCart>({}), [notes, setNotes] = useState("");
  const [checkout, setCheckout] = useState(emptyCheckout);
  const [bagOpen, setBagOpen] = useState(false), [selectedId, setSelectedId] = useState<string | null>(null);
  const [desiredDetailsQuantity, setDetailsQuantity] = useState(1), [announcement, setAnnouncement] = useState("");
  const [submission]=useState(()=>createBrasilSubmission<OrderDraft,BrasilOrder>()),[orderPending,setOrderPending]=useState(false);
  const selected=products.find(product=>product.id===selectedId)??null;
  const detailsLimit=selected?brasilRemaining(selected,cart[selected.id]??0):0;
  const detailsQuantity=Math.min(desiredDetailsQuantity,detailsLimit);
  useEffect(() => { if (!announcement) return; const timer = window.setTimeout(() => setAnnouncement(""), 2800); return () => window.clearTimeout(timer); }, [announcement]);
  const lines = brasilCartLines(cart, products), count = lines.reduce((sum, line) => sum + line.quantity, 0), subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  const visible = products.filter(product => (category === "Todos" || product.category === category) && searchable(`${product.name} ${product.ingredients}`).includes(searchable(search.trim())));
  function change(id: string, delta: number) {
    if(submission.pending){setAnnouncement('Confirme o envio anterior na sacola antes de alterar os itens.');return;}
    const product=products.find(p=>p.id===id);if(!product)return;
    if(delta>0&&(!storeOpen||brasilProductLimit(product)===0)){setAnnouncement(storeOpen?'Produto indisponível no momento.':'A loja está fechada para novos pedidos.');return;}
    if(delta>0&&delta>brasilRemaining(product,cart[id]??0)){setAnnouncement('A quantidade disponível mudou. Confira o limite do produto.');return;}
    setCart(current=>changeBrasilQuantity(current,id,delta));if(delta>0)setAnnouncement(`${product.name} adicionado ao pedido.`);
  }
  function filter(next: string) { setCategory(next); setSearch(""); }
  function showDetails(product: BrasilProduct) { setSelectedId(product.id); setDetailsQuantity(1); }
  return <div className="storefront brasil-storefront bb-identity" data-motion="on">
    <a className="br-skip" href="#cardapio">Pular para o cardápio</a>
    {introPreview ? <BrandIntro previewMotion captionFont={introFont}/> : null}
    {!introPreview ? <BrasilLoader/> : null}
    <header className="site-header br-header"><div className="container br-header-inner"><a href="#inicio" className="br-brand" aria-label="Brasil Burguer, início"><BrandLogo decorative priority/></a><nav className="br-nav" aria-label="Navegação principal"><a href="#cardapio" onClick={() => filter("Todos")}>Cardápio</a><a href="#cardapio" onClick={() => filter("Artesanais")}>Artesanais</a><a href="#acompanhamentos">Acompanhamentos</a></nav><button type="button" className="br-header-bag" aria-label={`Ver seu pedido, ${count} ${count === 1 ? "item" : "itens"}`} onClick={() => setBagOpen(true)}><ShoppingBag size={20}/><span>Seu pedido</span><b>{count}</b></button></div></header>
    <main id="inicio">
      <BrasilHero product={heroProduct} onFilter={filter} onDetails={() => showDetails(heroProduct)}/>
      <BrasilCategories products={products} onFilter={filter}/>
      <section id="cardapio" className="container br-menu" aria-labelledby="br-menu-title">
        {!storeOpen&&<p className="bb-store-closed" role="status">A loja está fechada para novos pedidos no momento. Você pode continuar conhecendo o cardápio.</p>}
        <div className="br-menu-heading"><div><span className="br-kicker">SEU PRÓXIMO FAVORITO ESTÁ AQUI</span><h2 id="br-menu-title">O CARDÁPIO<br/><span>É TODO SEU.</span></h2></div><p>Receitas prontas. Ingredientes à vista.<br/>Escolha seu burger e complete com uma batata.</p></div>
        <div className="bb-menu-layout"><aside className="bb-menu-rail"><div className="br-filters" role="group" aria-label="Filtrar cardápio">{categories.map(name => <button type="button" key={name} aria-label={name} aria-pressed={category === name} onClick={() => setCategory(name)}><span>{name}</span><b aria-hidden="true">{String(name === "Todos" ? products.length : products.filter(product => product.category === name).length).padStart(2, "0")}</b></button>)}</div><p className="bb-rail-note">Sua fome,<br/><strong>sua escolha.</strong></p></aside>
          <div className="bb-menu-content"><div className="bb-menu-search-row"><p className="br-result-count" role="status">{visible.length} {visible.length === 1 ? "opção para escolher" : "opções para escolher"}{category !== "Todos" ? ' · ' + category : ''}</p><div className="br-search"><Search size={18} aria-hidden="true"/><label className="br-sr-only" htmlFor="br-product-search">Buscar no cardápio</label><input id="br-product-search" type="search" placeholder="Procure seu favorito" value={search} onChange={event => setSearch(event.target.value)}/>{search ? <button type="button" aria-label="Limpar busca" onClick={() => setSearch("")}><X size={17}/></button> : null}</div></div>
            {visible.length ? <div className="br-product-grid">{visible.map(product => <BrasilProductCard key={product.id} product={product} locked={orderPending} quantity={cart[product.id] || 0} onChange={delta => change(product.id, delta)} onDetails={() => showDetails(product)}/>)}</div> : <div className="br-no-results"><Search size={33}/><h3>Nenhum sabor por aqui… ainda.</h3><p>Tente outro nome ou ingrediente.</p><button type="button" className="button primary" onClick={() => filter("Todos")}>Ver todo o cardápio <ArrowRight size={18}/></button></div>}
            <div className="br-consult"><span><GlassWater size={25}/></span><div><h3>Mais alguma companhia?</h3><p>Bebidas e combos: consulte as opções disponíveis com a Brasil Burguer.</p></div></div>
          </div>
        </div>
      </section>
      <BrasilSides products={products} onFilter={filter}/>
      <InstallApp/>
    </main>
    <footer className="br-footer"><div className="container br-footer-inner"><a href="#inicio" aria-label="Brasil Burguer, voltar ao início"><BrandLogo decorative/></a><p>O Brasil em cada mordida.</p><nav className="bb-footer-actions" aria-label="Links do rodapé"><a href="#cardapio">Voltar ao cardápio <ArrowUpRight size={17}/></a><a href="/admin" className="bb-admin-access">Admin <ArrowUpRight size={16} aria-hidden="true"/></a></nav></div></footer>
    {count ? <button type="button" className="br-floating-bag" onClick={() => setBagOpen(true)} aria-label={`Abrir seu pedido com ${count} itens, subtotal ${brasilMoney(subtotal)}`}><span className="br-floating-icon"><ShoppingBag size={23}/><b>{count}</b></span><span>Seu pedido<strong>{brasilMoney(subtotal)}</strong></span><ArrowRight size={21}/></button> : null}
    <div className={`br-toast${announcement ? " is-visible" : ""}`} role="status" aria-live="polite">{announcement ? <><Check size={17}/>{announcement}</> : null}</div>
    {selected ? <BrasilProductDetails product={selected} quantity={detailsQuantity} limit={detailsLimit} locked={orderPending} storeOpen={storeOpen} onQuantity={delta => setDetailsQuantity(value => value + delta)} onClose={() => setSelectedId(null)} onAdd={() => { change(selected.id, detailsQuantity); setSelectedId(null); }}/> : null}
    {bagOpen ? <BrasilBag submission={submission} onPending={setOrderPending} storeOpen={storeOpen} lines={lines} notes={notes} onNotes={setNotes} checkout={checkout} onCheckout={setCheckout} onPlaced={() => { setCart({}); setNotes(""); setCheckout(value => ({ ...value, needsChange: "", cashAmount: "" })); }} onChange={change} onRemove={id => setCart(current => { const next = { ...current }; delete next[id]; return next; })} onClose={() => setBagOpen(false)}/> : null}
  </div>;
}





