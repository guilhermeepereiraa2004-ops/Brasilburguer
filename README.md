# Brasil Burguer

Cardápio digital com sacola, envio e acompanhamento de pedidos, painel administrativo e instalação como PWA. Aplicação Next.js 16, React 19, Node.js 24 e PostgreSQL Neon exclusivo da Brasil Burguer.

Site: https://brasil-burguer.vercel.app

## Executar localmente

Na raiz deste repositório, com Node.js 24:

```sh
npm ci
npm run dev
```

Abra http://127.0.0.1:5184/. O admin fica em `/admin`.

Configure as variáveis privadas em `.env.local`, usando os recursos já provisionados da Brasil Burguer:

- `BRASIL_STORAGE=postgres`
- `BRASIL_DATABASE_URL`
- `BRASIL_DATABASE_EXPECTED_HOST`
- `BRASIL_AUTH_SECRET`
- `BRASIL_ADMIN_EMAIL`
- `BRASIL_APP_URL`

Não inclua credenciais ou dados de clientes no Git. `.env*`, `.vercel`, `.brasil-local`, dependências e arquivos gerados são ignorados. O modo local em arquivo existe somente quando configurado explicitamente; falhas do Neon não ativam fallback silencioso.

## Funcionalidades

- Hero com “O BRASIL EM CADA MORDIDA.”, hambúrguer em destaque e fumaça animada.
- 21 produtos iniciais, receitas prontas, preços individuais e edição pelo admin.
- Sacola com entrega, referência, nome e telefone; crédito, débito, Pix ou dinheiro, com cálculo de troco. O site registra a forma de pagamento; não processa cobrança online.
- Pedidos recebidos no admin, estoque opcional, clientes, caixa e taxa de entrega editável.
- Login administrativo independente em produção. Credenciais não fazem parte deste repositório.
- PWA: Android/desktop usam a janela nativa quando disponibilizada pelo navegador; iPhone/iPad recebem instruções. Fundo inicial vinho e admin sem ampliação automática.

## Estrutura

- `components/`: vitrine, hero, detalhes dos produtos, sacola, instalação e admin.
- `domain/`: regras de pedidos, estoque, valores, envio e instalação.
- `data/brasil-menu.json`: catálogo inicial; após a configuração, a gestão persistida prevalece.
- `lib/brasil-*` e `db/brasil/`: persistência e autenticação exclusivas desta aplicação.
- `public/brasil-burguer/`: logo, produtos e vídeos de abertura.

O projeto se originou de uma cópia independente do Point do Hambúrguer. O original permanece separado; suas integrações, credenciais e dados não devem ser reutilizados. Arquivos legados foram preservados, mas o runtime da Brasil Burguer bloqueia as antigas integrações. Não execute scripts ou migrações legados do Point.

## Verificar e compilar

```sh
npm run gate
```

Executa tipos, verificação de camadas, 36 testes e build, sem criar banco. Testes de integração Neon são separados e exigem uma base de teste exclusiva.

## Publicação

Vercel usa `npm ci` e `npm run build`, com variáveis privadas de produção configuradas no projeto Brasil Burguer. A publicação não cria nem migra o banco automaticamente.