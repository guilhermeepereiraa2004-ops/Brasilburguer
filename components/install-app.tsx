"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowRight, Check, Share, Smartphone, X } from "lucide-react";
import "@/app/install-app.css";
import { BrandLogo } from "@/components/brand-logo";
import { DecorativeSpark } from "@/components/decorative-spark";
import { brasilInstallPlatform, requestBrasilInstall, type BrasilInstallPlatform, type BrasilInstallPrompt } from "@/domain/brasil-install";

type InstallPrompt = Event & BrasilInstallPrompt;

export function InstallApp() {
  const promptRef = useRef<InstallPrompt | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<BrasilInstallPlatform>("desktop");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const update = () => setInstalled(standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    update();
    setPlatform(brasilInstallPlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints));
    const onPrompt = (event: Event) => { event.preventDefault(); promptRef.current = event as InstallPrompt; };
    const onInstalled = () => { promptRef.current = null; setInstalled(true); dialogRef.current?.close(); };
    standalone.addEventListener("change", update);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      standalone.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMessage("");
    try {
      const outcome = await requestBrasilInstall(platform, promptRef);
      if (outcome === "instructions" || outcome === "unavailable") {
        if (platform !== "ios") setMessage("A instalação automática não está disponível neste momento. Veja as opções do seu navegador.");
        if (!dialogRef.current?.open) dialogRef.current?.showModal();
      } else {
        setMessage(outcome === "accepted" ? "Conclua a instalação na janela do navegador." : "Tudo bem! Você pode instalar o Brasil Burguer quando quiser.");
      }
    } finally { busyRef.current = false; setBusy(false); }
  }

  if (installed) return null;

  return <section className="install-section container" aria-labelledby="install-heading">
    <div className="install-card">
      <div className="install-art" aria-hidden="true"><div className="install-phone"><span className="install-camera"/><span className="install-app-icon"><BrandLogo variant="icon" decorative/></span><strong>Brasil Burguer</strong><span>CLÁSSICOS & ARTESANAIS</span><div className="install-phone-pill"><Check size={13}/> Sempre por perto</div></div><span className="install-spark"><DecorativeSpark/></span></div>
      <div className="install-copy"><div className="eyebrow"><Smartphone size={15}/> BRASIL BURGUER SEMPRE COM VOCÊ</div><h2 id="install-heading">Seu cardápio.<br/> Sempre por perto.</h2><p>Instale no celular ou no computador e vá direto ao cardápio, sem precisar procurar o link. Seu próximo burger começa aqui.</p><button type="button" className="button primary install-button" disabled={busy} onClick={()=>void install()}><ArrowDownToLine size={19}/>{busy ? "Abrindo instalação…" : "Instalar o Brasil Burguer"}<ArrowRight size={18}/></button><small>Grátis. Sem loja de aplicativos. Sempre à mão.</small><p className="install-feedback" role="status">{message}</p></div>
    </div>
    <dialog ref={dialogRef} className="install-dialog" aria-labelledby="install-dialog-title" onClick={event=>{if(event.target===event.currentTarget){const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)event.currentTarget.close();}}}>
      <button type="button" className="install-close" aria-label="Fechar instruções" onClick={()=>dialogRef.current?.close()}><X size={22}/></button>
      <span className="install-dialog-icon"><Smartphone size={27}/></span><h2 id="install-dialog-title">Instalar o Brasil Burguer</h2><p>Seu cardápio sempre à mão, direto pelo ícone do aplicativo.</p>
      {platform === "ios" ? <><h3>No iPhone ou iPad</h3><ol><li>Abra este site no <strong>Safari</strong>.</li><li>Toque em <strong>Compartilhar <Share size={15}/></strong> no menu do navegador.</li><li>Escolha <strong>Adicionar à Tela de Início</strong>. Se aparecer, mantenha <strong>Abrir como App da Web</strong> ativado.</li><li>Confirme em <strong>Adicionar</strong>.</li></ol></> : platform === "android" ? <><h3>No Android</h3><ol><li>Abra este site no <strong>Chrome</strong>.</li><li>Toque no menu <strong>⋮</strong> do navegador.</li><li>Escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong> e confirme.</li></ol><p>Se a opção não aparecer, tente fora do navegador do Instagram ou WhatsApp, usando o Chrome.</p></> : <><h3>No computador</h3><ol><li>Abra este site no <strong>Chrome</strong> ou <strong>Microsoft Edge</strong>.</li><li>Clique no ícone de <strong>instalação</strong> na barra de endereço ou abra o menu <strong>⋮</strong> ou <strong>…</strong>.</li><li>Procure <strong>Instalar Brasil Burguer</strong> ou <strong>Instalar esta página como aplicativo</strong> e confirme.</li></ol><p>Se a opção não aparecer, confira se o aplicativo já está instalado ou tente em uma janela normal do Chrome ou Edge.</p></>}
      <p className="install-online-note">Você precisa de internet para consultar o cardápio e fazer pedidos.</p><button type="button" className="button primary" onClick={()=>dialogRef.current?.close()}>Entendi <Check size={17}/></button>
    </dialog>
  </section>;
}
