import { BrandLogo } from "./brand-logo";
import "@/app/brasil-burguer.css";
export function BrasilPreviewNotice() {
  return <main className="br-preview-notice"><a href="/" aria-label="Brasil Burguer, início"><BrandLogo/></a><span className="br-kicker">BRASIL BURGUER</span><h1>Esta é uma prévia<br/>do nosso cardápio.</h1><p>O atendimento e a administração ainda não estão disponíveis por aqui. Explore os sabores e monte o resumo dos seus favoritos.</p><a className="button primary" href="/#cardapio">Voltar ao cardápio →</a></main>;
}
