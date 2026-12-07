'use client';
import {useState,type FormEvent} from 'react';
import {ArrowRight,LockKeyhole,Eye,EyeOff} from 'lucide-react';
import {BrandLogo} from './brand-logo';
import '@/app/brasil-admin-login.css';
export function BrasilAdminLogin(){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[show,setShow]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;const form=new FormData(event.currentTarget);setBusy(true);setError('');
    try{
      const response=await fetch('/api/brasil/auth/sign-in/username',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.get('username'),password:form.get('password')})});
      if(!response.ok){setError(response.status===429?'Muitas tentativas. Aguarde um minuto e tente novamente.':'Usuário ou senha inválidos.');return;}
      window.location.assign('/admin');
    }catch{setError('Não foi possível entrar. Confira sua conexão e tente novamente.');}finally{setBusy(false);}
  }
  return <main className="ba-login"><section className="ba-login-card"><a className="ba-login-logo" href="/" aria-label="Brasil Burguer, voltar ao site"><BrandLogo/></a><span className="ba-login-kicker">PAINEL DA LOJA</span><h1>Seu negócio.<br/><em>Nas suas mãos.</em></h1><p>Entre para acompanhar os pedidos<br/>e cuidar da Brasil Burguer.</p><form onSubmit={submit}><label htmlFor="brasil-login-user">Usuário<input id="brasil-login-user" name="username" autoComplete="username" required maxLength={40} placeholder="Seu usuário" disabled={busy}/></label><label htmlFor="brasil-login-password">Senha<span className="ba-login-password"><input id="brasil-login-password" name="password" type={show?'text':'password'} autoComplete="current-password" required maxLength={128} placeholder="Sua senha" disabled={busy}/><button type="button" aria-label={show?'Ocultar senha':'Mostrar senha'} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>{error?<p role="alert" className="ba-login-error">{error}</p>:null}<button className="ba-login-submit" type="submit" disabled={busy}><LockKeyhole size={17}/>{busy?'Entrando…':'Entrar no painel'}<ArrowRight size={19}/></button></form><a className="ba-login-back" href="/">Voltar ao cardápio</a></section></main>;
}
