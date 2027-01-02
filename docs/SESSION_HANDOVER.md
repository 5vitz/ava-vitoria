# 📍 Protocolo de Passagem de Bastão (Handover) — AVA Sem Limites

Este documento é a nossa âncora de persistência para as sessões de planejamento e codificação. Ele deve ser lido no início de cada sessão e atualizado ao final.

---

## 🧭 0. CONSTRUCTOR — Direcionador Arquitetural de Médio Prazo (`StarINK` SaaS · Hub Multi-Lojas PoD)

> **Visão Estratégica do Genera (Atualizado em 25/12/2026):** Todo desenvolvimento doravante leva em conta que o destino final da tecnologia é virar o **`StarINK`** — um **SaaS / Hub de Hospedagem de Lojas PoD *White-Label*** (propriedade exclusiva do Genera, marca já publicada no INPI). A **AVA Sem Limites** (empresa dos 4 sócios) é o **Cliente Fundador / Loja #1 (Case Modelo)** operando sobre o motor do `StarINK` com painel personalizado (nome, logo e identidade própria).

**Regras de Construção (Zero Overengineering Hoje · Preparado para Escalar Amanhã):**
1. **Nada chumbado em código novo (White-Label Nativo):** Nome da marca, logo, favicon, cor de destaque, filosofia, Base de Conhecimento, fontes e tema devem sempre vir de configuração/PostgreSQL (`Store` / `brandConfig`, nunca hardcoded na lógica de negócio).
2. **Desacoplamento via API (`/api/...`):** Manter o frontend (Vitrine) e o Cockpit consumindo dados limpos via API, facilitando que futuras lojas/domínios pluguem no mesmo motor central (arquitetura *Headless* Multi-Tenant na mesma VPS Contabo via Nginx/Caddy + Middleware `Host`).
3. **Separação clara entre Camada da Plataforma (`StarINK`) e Camada da Loja (`Tenant`):**
   - **Plataforma `StarINK` (compartilhada entre todas as lojas):** Motor Multi-Tenant, Cockpit Admin *White-Label*, `AvaMockupStudio`, Motor de Criação IA & Créditos, conectores de Bling ERP/NF-e, Mercado Pago e Dimona PoD, Cofre, `Dr. Counter` e `Dr. Lex`.
   - **Loja / Tenant (isolável por `store_id` / `store_slug`):** Domínio próprio, Logo/Tema visual do Painel e da Vitrine, Coleções/Produtos, Artes/Prompts, Pedidos, Credenciais próprias (MP/Bling/Dimona), Base de Conhecimento do Agente Tipográfico e `Eva` SAC.
4. **Foco do Presente:** Prioridade #1 absoluta continua sendo validar 100% o **Painel e o Frontend da AVA Sem Limites** vendendo e operando redondos antes de virar a chave Multi-Tenant para a Loja #2.

### 🧠 0.1 Blueprint Futuro (Depto 06 & Depto 08 / Holding): `AVA Agency Engine` (Referência: Engenharia Reversa *Agency Machine*)
> **Contexto (21/12/2026):** Mapeado para implementação futura (pós-estabilização e primeiras vendas da Loja #1), aproveitando a infraestrutura já existente no Cockpit (PostgreSQL + Next.js + Gemini API + `AvaMockupStudio` + `Agente Tipográfico`) sem dependência de SaaS externo ou assinatura extra de Claude.
- **Arquitetura *Hub-and-Spoke* (1 Orquestrador + Especialistas por Área + Gate de Qualidade):**
  1. **Estratégia (`O Arquiteto AVA`):** ponto único de conversa que recebe um objetivo ou produto da Grade (`A001`...) e orquestra o pipeline completo.
  2. **Inteligência:** `O Espião` (pesquisa de tendências/concorrentes) + `O Oráculo` (leitura de métricas/vendas do Bling/MP/Tráfego).
  3. **Copywriting (3 frentes):** `Copy de Oferta/Página`, `Copy de Conteúdo Orgânico` e `Copy de Conversas de Venda` (Direct/WhatsApp).
  4. **Criação:** `Branding` (guardião da voz/filosofia), `Designer de Artes` (criativos estáticos usando os mockups `9:16`/`1:1` e `+ Lookbook` já gerados), `Designer de Página` (landing pages de campanha) e `Editor de Vídeo` (Reels/TikTok `9:16` 100% open-source via **Remotion + FFmpeg** + legendas dinâmicas).
  5. **Distribuição:** `Social Media` (calendário editorial multicanal) + `Gestor de Tráfego` (estruturação de campanhas prontas para aprovação).
  6. **Tecnologia & Expansão:** `Dev` (integrações) + `Mestre de Skills` (criação/refino de novas receitas sem reprogramar o motor).
  7. **Qualidade (`O Revisor`):** filtro automático obrigatório contra a Filosofia/Antifilosofia da marca e ortografia antes de entregar para a **Aprovação Humana (*Human-in-the-Loop*)**.
- **Motores Complementares (100% integráveis por `storeId` na Holding):**
  - **`Super Cérebro` (Evolução da Base de Conhecimento Viva no PostgreSQL):** registrar cada peça aprovada/reprovada por marca, retroalimentando tom de voz, preferências visuais e ofertas.
  - **`Banco da Agência` (Asset Library local):** trilhas, efeitos sonoros (SFX), transições, elementos gráficos e LUTs/filtros plugados no `Editor`.
  - **`Acervo Open-Source (R$ 0/mês)`:** ferramentas locais acionadas sob demanda (ex.: `FFmpeg`, `Remotion`, transcrição/legendas), mantendo custo marginal próximo de zero.

---

## 1. O que realizamos nesta sessão (Estado Atual — 01/01/2027 · Tarde/Noite · Arquitetura `StarINK Site Studio` · Prancha 06 · Mockup `starink.com.br` · Estimativa em Horas & DNS Contabo)

*   **🏗️ CONCEITO & ARQUITETURA DO `STARINK SITE STUDIO` — CONSTRUTOR DE SITES HÍBRIDO (`IA + MANUAL + MISTO`) ✅:**
    *   **Alinhamento Estratégico (Liberdade Criativa em Estrutura Blindada):** definido que o diferencial de frontend da **StarINK** não será "3 ou 4 templates engessados" nem "tela livre caótica estilo Wix", mas um **Construtor Editorial Modular Híbrido** com **Preview Real ao Vivo** e erro zero:
        *   **3 Modos sobre o mesmo Estado JSON (`themeConfig` + `pagesConfig` + R2):** `✨ Copiloto IA` (cria/edita blocos, gera Logo + Favicon pela filosofia e imagens de Hero via *Tool Calling*, nunca HTML solto), `🎛️ Editor Manual` (upload de mídias próprias + controle total de blocos, ilimitado em todos os planos) e `⚡ Fluxo Misto` (IA monta e humano lapida, ou vice-versa, com `Ctrl+Z`, `Rascunho` separado do `Publicado` e validação estrita de schema).
    *   **Acoplamento Sem Ruptura, DNS Contabo & Estimativa Realista em Horas:**
        *   Confirmado **Envelopamento Progressivo (*In-Place*)**: 1 único repositório/deploy, **zero mudança de rotas da AVA**, `starink.com.br`, `avasemlimites.com.br` e futuras lojas apontando para o mesmo IP Contabo (`31.220.102.2`) via Cloudflare + Nginx + `resolveStore()`;
        *   **Estimativas fechadas em horas líquidas:** **Bloco A** (Prancha 05 · Multi-Tenant Base: **`8h a 10h`**) e **Bloco B** (Prancha 06 · Site Studio em 3 etapas independentes: **`26h a 38h`** — Etapa 1 Motor `JSON ➔ Vitrine` `4h–6h`, Etapa 2 Editor Manual + Preview `14h–20h`, Etapa 3 Copiloto IA + Logo/Hero `8h–12h`).
    *   **Entregáveis Salvos em [`docs/SaaS/`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS):**
        *   **[`PRANCHA_06_SITE_STUDIO_HIBRIDO.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/PRANCHA_06_SITE_STUDIO_HIBRIDO.pdf):** nova prancha oficial (2 páginas no padrão visual das Pranchas 01–05) documentando os 3 modos, catálogo de blocos, *Tool Calling* IA, DNS/roteamento sem ruptura, tabela de horas líquidas e monetização por Créditos IA;
        *   **[`MOCKUP_STARINK_SITE.html`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/MOCKUP_STARINK_SITE.html) & [`MOCKUP_STARINK_SITE.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/MOCKUP_STARINK_SITE.pdf):** mockup navegável e interativo (abas `Copiloto IA / Manual / Misto` clicáveis no navegador) da página institucional/comercial da `starink.com.br`.
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Colher retorno dos sócios sobre o novo Frontend já no ar** + popular a coleção `Good Goes On · Verão 2027` na Vitrine.
    2. **Ativar 1 Chave PIX na conta PJ da AVA no Mercado Pago** (*Área Pix ➔ Minhas chaves*, CNPJ `55.197.681/0001-11` ou aleatória) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) ➔ Google 2FA + virada do Bling (`Homologação ➔ Produção`).
    3. **Início de Jan/2027:** conectar **OpenRouter pré-pago** no `/api/studio/ai` e agentes da AVA + retomar **Alteração Contratual `STAR INK LTDA`** (JUCEES · CNAEs `6203-1/00` e `6311-9/00`) + acompanhar **INPI (`946421552`)**.
    4. **Executar Bloco A do `StarINK` Multi-Tenant (Prancha 05 · `8h–10h`: `Store` já prevendo `themeConfig`/`pagesConfig` JSON da Prancha 06 + `store_id` + backup PostgreSQL)** quando o Genera der o sinal verde + ligar formulários de Contato/Trocas ao banco (`Depto 05 · SAC`) + Kit Etiqueta Interna Dimona (`8×8 cm` Cinza Prata).

---

### Histórico da Madrugada (01/01/2027 · Polimento Editorial Completo em Produção · Cores Randômicas · Luz de Galeria · Header Vidro Prata · Faixas `4px`)

*   **✨ POLIMENTO EDITORIAL DE PRECISÃO NO FRONTEND PÚBLICO (`npx tsc --noEmit` — 0 ERROS · VALIDADO EM PRODUÇÃO PELO GENERA) ✅:**
    *   **Página `/contato` ([`contato/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/contato/page.tsx) & [`contato/page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/contato/page.module.css)):**
        *   Excluídos os botões redundantes `RASTREAR PEDIDO` e `TROCAS E DEVOLUÇÕES` (Navalha de Ockham);
        *   E-mail oficial atualizado para **`avasemlimites@gmail.com`**;
        *   Compactação vertical dos campos (`Nome`, `E-mail`, `Telefone`, `Mensagem`) e paddings para o botão **`ENVIAR MENSAGEM`** caber 100% na primeira dobra; divisória inferior até o Rodapé cravada em **`4px`** sem borda extra.
    *   **Vitrine & Tela de Compra com Cores Randômicas ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.tsx), [`ProductGrid.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductGrid.tsx), [`ProductCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.tsx), [`produtos/[slug]/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/page.tsx) & [`ProductDetailsClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/ProductDetailsClient.tsx)):**
        *   Extirpado o default fixo `Cinza Chumbo`: cada card da Vitrine agora sorteia uma cor inicial **no servidor (`force-dynamic`)** a cada abertura (evitando repetir a mesma cor do card vizinho quando há >1 cor, com zero flash de hidratação);
        *   Clicar no card leva `?cor=<corAtiva>` para a Tela de Compra (100% coerente); links diretos de produto sem `?cor=` também sorteiam a cor inicial ao acaso.
    *   **Página `/sobre-nos` — Cinema Mudo 1920 Refinado ([`sobre-nos/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/sobre-nos/page.tsx) & [`sobre-nos/page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/sobre-nos/page.module.css)):**
        *   Removido o `<rect>` da borda reta externa em `SilentFilmFrame`, deixando apenas a moldura ornamental desenhada nos 12 capítulos;
        *   Cabeçalho `Mural Ava` simétrico (`48px` topo/base) + 1º capítulo (`.chapterBoard:first-child`) com altura mínima adaptativa (`max(400px, calc(100vh - 250px))`) fechando a primeira dobra sem dar spoiler das fotos abaixo.
    *   **Faixa Editorial de 4 Diferenciais — Efeito "Luz de Galeria" ([`BrandPillarsSection.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/BrandPillarsSection.module.css)):**
        *   Animação 100% CSS puro de névoa/feixe diagonal ultra-sutil (`112deg`, `11s linear infinite`, `-72% → +72%`, loop contínuo sem tempo morto + micro-realce sincronizado em `01 → 02 → 03 → 04` + suporte `prefers-reduced-motion`).
    *   **Header Vidro Prata Leitoso ao Rolar ([`Header.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/Header.tsx) & [`components.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/components.module.css)):**
        *   Prata sólido no topo; ao rolar (`scrollY > 8`), transiciona para vidro prata leitoso denso (`rgba` `95%/93%` + `blur(36px)` + sombra projetada `0 10px 26px rgba(0,0,0,0.14)`).
    *   **Uniformização Milimétrica das 3 Faixas Pratas em `4px` ([`page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.module.css), [`BrandPillarsSection.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/BrandPillarsSection.module.css), [`AtendimentoSection.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/AtendimentoSection.module.css) & [`Footer.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/Footer.module.css)):**
        *   Removidas as bordas horizontais que se somavam de forma desigual nas junções — as 3 faixas (`Vitrine ➔ Diferenciais ➔ Atendimento ➔ Rodapé`) agora exibem **exatos `4px` limpos** do fundo cinza prata.
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Colher retorno dos sócios sobre o novo Frontend já no ar** + popular a coleção `Good Goes On · Verão 2027` na Vitrine.
    2. **Ativar 1 Chave PIX na conta PJ da AVA no Mercado Pago** (*Área Pix ➔ Minhas chaves*, CNPJ `55.197.681/0001-11` ou aleatória) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) ➔ Google 2FA + virada do Bling (`Homologação ➔ Produção`).
    3. **Início de Jan/2027:** conectar **OpenRouter pré-pago** no `/api/studio/ai` e agentes da AVA + retomar **Alteração Contratual `STAR INK LTDA`** (JUCEES · CNAEs `6203-1/00` e `6311-9/00`) + acompanhar **INPI (`946421552`)**.
    4. **Executar Bloco 1 do `StarINK` Multi-Tenant (`Store` + `store_id` + backup PostgreSQL)** quando o Genera der o sinal verde + ligar formulários de Contato/Trocas ao banco (`Depto 05 · SAC`) + Kit Etiqueta Interna Dimona (`8×8 cm` Cinza Prata).

---

### Histórico da Sessão Anterior (31/12/2026 · Tarde/Noite · Reforma Editorial do Frontend · Sobre Nós Cinema Mudo 1920 · Tríade Metodológica · Fix Índice `A00X` & Card Vazio)

*   **🌐 REFORMA EDITORIAL COMPLETA DO FRONTEND PÚBLICO (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **Footer Global Editorial ([`Footer.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/Footer.tsx), [`Footer.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/Footer.module.css) & [`layout.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/layout.tsx)):** componente global único (oculto em `/admin`), inspirado na clareza do Barra Crew e preparado para *White-Label*: 5 colunas (`Logo` · `Termos e Condições` · `Atendimento` · `AVA Sem Limites` · `Social` com ícone do Instagram), linha inferior `CNPJ: 55.197.681/0001-11 - AVA Sem Limites - Vitória | Espírito Santo | Brasil - Powered by StarINK` + botão circular preto `↑` voltar ao topo; removidos os rodapés duplicados antigos de todas as páginas.
    *   **Home & Header ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.tsx), [`Header.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/Header.tsx), [`BrandPillarsSection.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/BrandPillarsSection.tsx) & [`AtendimentoSection.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/AtendimentoSection.tsx)):**
        *   Removido `SalesChannelsSection` (Card das Plataformas ainda não integradas) da Home e retirado `Atendimento` do menu superior (topo limpo: `Loja` · `Sobre Nós` · `Contato` + Sacola);
        *   Adicionada a **Faixa Editorial de 4 Diferenciais** (`01 Algodão Premium` · `02 Estampa em Alta Definição` · `03 Envio para Todo o Brasil` · `04 Troca Fácil em 7 Dias`), 100% full-bleed horizontal com divisórias `1px`;
        *   Criada a seção **Atendimento ao Cliente** 100% em português direto (zero termos em inglês), 100% full-bleed horizontal, título `Exotc350` dentro do card, **quadro único de resposta instantânea** (Navalha de Ockham — fim dos balões pretos empilhados) e **3 faixas pratas rigorosamente uniformes (`64px` desktop / `54px` mobile)**; página [`/atendimento`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/atendimento/page.tsx) reutiliza o mesmo componente com abas para links do Footer (`?aba=trocas`, `?aba=politicas`);
        *   **Blindagem de Cards Vazios ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.tsx) & [`ProductCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.tsx)):** cards em rascunho sem imagem vinculada são filtrados da Vitrine pública e extirpado o fallback fantasma `/imagens/COLECAO/01.jpg`.
    *   **Página `/contato` ([`contato/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/contato/page.tsx) & [`contato/page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/contato/page.module.css)):** repaginada 100% full-bleed horizontal na Estética da Subtração (título `Exotc350`, grid 2 colunas com divisória `1px`, canais diretos + chips de assunto + formulário limpo, zero rastros de `AVA Vitória` / `@ava.vitoria`).
    *   **Página `/sobre-nos` — Mural AVA Contínuo + 12 Capítulos Estilo Cinema Mudo 1920 ([`sobre-nos/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/sobre-nos/page.tsx), [`sobre-nos/page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/sobre-nos/page.module.css) & [`layout.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/layout.tsx)):**
        *   Fluxo vertical contínuo 100% largura sem espaço (`gap: 0`) das 32 pranchas (fim do grid de cards e lightbox);
        *   Todos os **12 Capítulos de texto** (`mural_1, 3, 5, 7, 12, 17, 19, 20, 21, 23, 27, 29`) convertidos em **intertítulos HTML reais sobre preto absoluto `#000000`**, com **moldura SVG ornamental estilo Cinema Mudo acinzentada (`opacity: 0.58`)**, fonte **`Cormorant Garamond` peso 300** (`rgba(255,255,255,0.72)`), altura compacta (`min-height: 360px` cabendo inteira na primeira dobra) e ortografia revisada preservando 100% a alma da história.
*   **🛠️ CORREÇÕES CIRÚRGICAS NO STUDIO (`DEPTO 07`) & GOVERNANÇA (`GEMINI.md`) ✅:**
    *   **Contador `A00X` & Unicidade de Nome ([`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx) & [`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts)):** `Salvar Nome` agora reserva e incrementa `A001 → A002 → A003...` mesmo antes de importar camadas; `readArtworkSequenceState()` garante `nextSeq > maxUsed` olhando registro, Artes Salvas e Bandeja; aplicada Navalha de Ockham em nome duplicado (apenas avisa e mantém o índice atual aguardando nome inédito, sem sobrescrever nem voltar para `A001`).
    *   **Card `4 · Editar Camada` ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** removido `opacity: 0.68` para nunca parecer desabilitado.
    *   **Tríade Metodológica Formalizada ([`GEMINI.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/GEMINI.md#L19-L35)):** imortalizados **Einstein** (*do grande para o pequeno · Plataforma → Componente*), **Lincoln** (*9 dias afiando o machado*) e **Navalha de Ockham** (*minimalismo & subtração*), carregados automaticamente em toda sessão.
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Subir o deploy do último ajuste das 3 faixas pratas (`64px`)** *(ato soberano do Genera)* + colher retorno dos sócios sobre o novo Frontend e a nova página **Sobre Nós** + popular a coleção `Good Goes On · Verão 2027` na Vitrine.
    2. **Ativar 1 Chave PIX na conta PJ da AVA no Mercado Pago** (*Área Pix ➔ Minhas chaves*, CNPJ `55.197.681/0001-11` ou aleatória) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) ➔ Google 2FA + virada do Bling (`Homologação ➔ Produção`).
    3. **Início de Jan/2027:** conectar **OpenRouter pré-pago** no `/api/studio/ai` e agentes da AVA + retomar **Alteração Contratual `STAR INK LTDA`** (JUCEES · CNAEs `6203-1/00` e `6311-9/00`) + acompanhar **INPI (`946421552`)**.
    4. **Executar Bloco 1 do `StarINK` Multi-Tenant (`Store` + `store_id` + backup PostgreSQL)** quando o Genera der o sinal verde + ligar formulários de Contato/Trocas ao banco (`Depto 05 · SAC`) + Kit Etiqueta Interna Dimona (`8×8 cm` Cinza Prata).

---

### Histórico da Virada (30–31/12/2026 · Calibração Estonada + Luz no Técnico · Tracejado Quadro · Proteção da Bandeja no Zerar Grades · Alinhamento `StarINK` & OpenRouter)

*   **🎨 POLIMENTO CIRÚRGICO DO PALCO, CORES ESTONADAS, TELA DE COMPRA & BIBLIOTECA (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **Tracejado A3 do Modo `Quadro` 100% Visível nas 4 Bordas ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx#L1414-L1437)):** corrigida a caixa do modo `Quadro` (antes calculada para `600×800`, vazando 18px abaixo do palco `600×740`) para respeitar dinamicamente `stageLogicalH` com razão exata Dimona `29×42` (`472×684` em `3:4` e `376×544` em `1:1`, folga superior `32px` e inferior `24px`).
    *   **Calibração 1:1 das 5 Cores Estonadas + Luz Difusa & Microvariação Estonada no Técnico ([`dimonaSkuCatalog.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaSkuCatalog.ts#L50-L75), [`studioCanvasPhysics.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/studioCanvasPhysics.ts#L862-L1028), [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx#L1587-L1606) & [`ProductDetailsClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/ProductDetailsClient.tsx#L50-L59)):**
        *   Criada paleta dedicada da `Estonada Prime` casada 1:1 com as fotos Artísticas oficiais da Dimona (`#464747` Chumbo, `#4B5564` Marinho, `#5B5D51` Musgo, `#8D684C` Marrom, `#5E545B` Vinho Uva), mantendo intactas as cores lisas dos demais modelos e sincronizando as bolinhas da Tela de Compra com a Vitrine;
        *   Criado `renderTintedTechnicalGarment()` compensando o tom off-white da base 4K + aplicando **luz difusa de estúdio e micro-nuvens sutis de lavagem estonada** (em cache, exclusivo para `estonada_*`, zero interferência na Arte/A3) — validado pelo Genera!
    *   **Aviso Editorial de Variação de Cor na Tela de Compra ([`ProductDetailsClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/ProductDetailsClient.tsx#L444-L451) & [`product-details.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/product-details.module.css#L179-L185)):** incluída nota discreta abaixo das cores informando sobre sutis variações por iluminação, processo artesanal estonado e calibração de tela.
    *   **Proteção da Bandeja de Artes no Botão `Zerar Grades & Biblioteca` ([`storage.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/storage.ts#L242-L260), [`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts#L1599-L1651) & [`MediaLibraryClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/MediaLibraryClient.tsx#L103-L106)):** `purgeStoreMediaFromR2` agora aceita `subPrefix` (`05-grade` / `04-grade`); o botão em `/admin/media` foi renomeado para **`Zerar Grades & Biblioteca`** e passa a limpar **apenas** `mediaAsset`, `MEDIA_LIBRARY_KEY`, `PRODUCT_GRID_KEY` e pastas de Grade no R2 — **preservando 100% intactas as Artes da Bandeja do Studio (`01-inicial`, `02-intermediaria`, `03-final`, `04-aplicada`), Prompts e Códigos (`A00X`)** para regerar grades sem refazer artes.
*   **🧭 ALINHAMENTO ESTRATÉGICO `STARINK` + GOVERNANÇA FINANCEIRA (VIRADA 2026 ➔ 2027):**
    *   **Diagnóstico transparente `StarINK`:** ~75–80% já pronto; faltam 4 blocos cirúrgicos (Blocos 1–3 para a AVA rodar como `store_id = 'ava'` 100% invisível para os sócios; Bloco 4 para plugar a Loja #2 com credenciais isoladas).
    *   **Google One / AI Pro (~R\$ 100/mês) MANTIDO:** essencial para a cota de 5h e modelos de ponta no Antigravity + 2 TB Drive/Gmail.
    *   **Cronograma da próxima semana (início de janeiro/2027):** (1) colocar crédito pré-pago avulso na **OpenRouter** (sem mensalidade; confirmado suporte completo a **Google Gemini** texto + imagem *Nano Banana* + `usage.cost`) e plugar `/api/studio/ai` + agentes; (2) retomar a **Alteração Contratual da `STAR INK LTDA`** na JUCEES (CNAEs `6203-1/00` e `6311-9/00`); (3) **INPI (`946421552`)** já protocolado e em andamento.
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Continuar testes do Palco de 6 Cards + Multi-Seleção (`☑`)** + revisar a 4ª fase `Arte Aplicada` na bandeja `SavedMockupsTray` + regerar grades com as cores estonadas calibradas.
    2. **Ativar 1 Chave PIX na conta PJ da AVA no Mercado Pago** (*Área Pix ➔ Minhas chaves*, CNPJ `55.197.681/0001-11` ou aleatória) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) ➔ Google 2FA + virada do Bling (`Homologação ➔ Produção`).
    3. **Próxima semana (Jan/2027):** conectar **OpenRouter pré-pago** no `/api/studio/ai` e agentes da AVA + retomar **Alteração Contratual `STAR INK LTDA`** (JUCEES) + acompanhar **INPI (`946421552`)**.
    4. **Executar Bloco 1 do `StarINK` Multi-Tenant (`Store` + `store_id` + backup PostgreSQL)** quando o Genera der o sinal verde (custo R\$ 0) + **Sessão Especial Instagram** + Kit Etiqueta Interna Dimona (`8×8 cm` Cinza Prata) & amostras.

---

### Histórico da Madrugada (30/12/2026 · Vitrine & Tela de Compra Filtradas por Cor · Banner Gola HD · Palco 6 Cards + Multi-Seleção de Camadas)

*   **🛒 VITRINE, TELA DE COMPRA & GRID MANAGER — POLIMENTO EDITORIAL COMPLETO (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **Exclusão Segura de Cards com Pedidos Vinculados ([`actions.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/grid-manager/actions.ts#L76-L125) & [`GridManagerClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/grid-manager/GridManagerClient.tsx#L271-L284)):** corrigido erro `P2003` (`onDelete: Restrict` em `order_items`) — produtos sem pedidos continuam excluídos definitivamente; produtos com pedidos vinculados são arquivados com segurança (`is_active: false`, `collection_id: null` + liberação do `slug`) preservando o histórico financeiro intacto.
    *   **Prévia do Grid Manager 100% em `3:4` + Scroll Horizontal Visível ([`grid-manager.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/grid-manager/grid-manager.module.css) & [`GridManagerClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/grid-manager/GridManagerClient.tsx#L590)):** `.cardImageContainer`, `.playerFrameFixedTipo1` (`210px`), `.carouselThumb` (`75px`) e rótulo `Tipo 1 (3:4)` alinhados à Vitrine real + barra horizontal sempre visível nas miniaturas vinculadas.
    *   **Filtro Inteligente por Cor na Tela de Compra ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/page.tsx#L72-L95) & [`ProductDetailsClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/ProductDetailsClient.tsx#L87-L195)):** fim da "linguiça" de 31 imagens — default **`Cinza Chumbo`** (ou `?cor=` clicada na Vitrine), exibindo apenas as **5 imagens da cor ativa** (`Técnico Frente | Técnico Costas | Artístico Frente | Artístico Costas | Quadro A3`) sem duplicar `3:4` + `1:1`; carrinho também recebe a foto exata da cor escolhida.
    *   **Carrossel da Vitrine Filtrado por Cor + Hover Restrito à Camiseta ([`ProductCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.tsx)):** setinhas `‹` `›` e bolinhas navegam apenas nas 5 fotos da cor ativa (default `Cinza Chumbo`); zona de disparo do crossfade `Frente ⇄ Costas` restrita à silhueta da camiseta (`14%/12%/12%/12%`), permitindo clicar nas bolinhas de cor embaixo sem virar a peça para as Costas.
    *   **Banner Full-Width da Gola HD na Tela de Compra ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/page.tsx#L100-L114) & [`product-details.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/product-details.module.css#L214-L236)):** inserida `hero-gola-ava-prata.jpg` (`2230×705 px`) em 100% da largura logo abaixo do encerramento do Quadro e do Card de Compra.
*   **🎨 REESTRUTURAÇÃO DO PALCO (`DEPTO 07`) — 6 CARDS RETRÁTEIS + GATE DE NOME + HERANÇA UNIVERSAL + MULTI-SELEÇÃO DE CAMADAS (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **Nova Arquitetura em 6 Cards ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx), [`LayerPanel.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/LayerPanel.tsx) & [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx)):**
        1. **`1 · Obra & Identidade`:** `Nome da Obra`, `Código (A00X)`, `Salvar/Renomear`, `+ Nova Obra`, `Abrir Salvas` e `Salvar Rascunho` + **Gate de Nome Obrigatório** (bloqueia importação/criação de camada sem nome, exibe alerta, abre o Card 1 e foca o input de Nome).
        2. **`2 · Peça & Modelo`:** preservado 100% intacto.
        3. **`3 · Camadas`:** criação unificada (`+ Importar (Lote)`, `+ Texto`, `Criar com IA`, `Recriar Prompt`, `Criar Frase (IA)`), renomeação inline (`✎` ou duplo clique), **`Limpar Palco`** no rodapé e **Multi-Seleção de Camadas (`☑` + `Selecionar Todas`)** — aposentados `Unificar / Desunificar` e o bug do Snapshot! Com 2+ camadas marcadas (`☑`), o Palco desenha caixa roxa única com 4 cantos para **mover, usar setas (`← → ↑ ↓`) e redimensionar proporcionalmente em conjunto** sem perder posição nem editabilidade.
        4. **`4 · Editar Camada`:** Aparência + **Herança Universal de Tratamento de Imagem** (`Remover Fundo IA`, `Suavizar Bordas`, `P&B Alto Contraste`, `Upscale 300 DPI`, `Remover Fundo Claro`, `Inverter p/ Malha Escura`) funcionando sobre **qualquer camada de imagem selecionada**.
        5. **`5 · Física do Tecido`:** preservado 100% intacto.
        6. **`6 · Gerar Grade`:** absorveu todos os botões soltos da base em **2 Passos Seguros** (`Passo 1: ✓ Aprovar Arte Final / SHA-256` ➔ **habilita** `Passo 2: ⚡ Gerar Grade`, pedindo reaprovação se houver alteração posterior) + Downloads Avulsos. Bandeja `SavedMockupsTray` mantida intacta abaixo.
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Testar ao vivo o novo Palco de 6 Cards + Multi-Seleção (`☑` mover/redimensionar em conjunto) + Gate de Nome + Card 6 em 2 passos** e coletar a lista de correções finas da rodada seguinte.
    2. **Revisar a 4ª fase `Arte Aplicada` na bandeja `SavedMockupsTray`** e eventuais ajustes visuais/funcionais nos 6 Cards.
    3. **Ativar 1 Chave PIX na conta PJ da AVA no Mercado Pago** (*Área Pix ➔ Minhas chaves*, CNPJ `55.197.681/0001-11` ou aleatória) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) ➔ Google 2FA + virada do Bling (`Homologação ➔ Produção`).
    4. **Conversar sobre a `StarINK` & revisar as 5 Pranchas (`docs/SaaS/PRANCHA_01..05.pdf`)** ➔ sinal verde para **Fase 1 do Degrau 1 (`Store` + `store_id` + backup PostgreSQL)** + **INPI (`946421552`) & JUCEES** (BuscaWeb + CNAEs `6203-1/00` e `6311-9/00`).
    5. **Conectar OpenRouter (pré-pago ~US\$ 10 sem auto-recarga)** no `/api/studio/ai` e agentes da AVA + **Sessão Especial Instagram** + Kit Etiqueta Interna Dimona (`8×8 cm` Cinza Prata) & amostras.

---

### Histórico da Tarde/Noite (29/12/2026 · Alinhamento Gêmeo Costas 4K · Vitrine `3:4` + Crossfade · Grade `3:4`×`9:16` + R2 `producao | biblioteca | atelier` · Limpeza Bolinhas)

*   **🎯 LOTE CIRÚRGICO DA TARDE (29/12/2026 · `npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **Alinhamento Geométrico Gêmeo Frente ➔ Costas ([`AVA_Mockup_Mestre_4K_Costas_RGBA.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Mockup_Mestre_4K_Costas_RGBA.png)):** reconstruída a matriz das Costas usando `AVA_Mockup_Mestre_4K_Frente_RGBA.png` (intocada) como gabarito exato de silhueta externa (`bbox: 68, 362, 1431, 1642` — **0 px de diferença** em mangas, ombros, tronco e barra) preservando a gola traseira fechada original (backup em `docs/BACKUP_TESTES_DEZ2026/AVA_Mockup_Mestre_4K_Costas_RGBA_antes_alinhamento.png`).
    *   **Vitrine `3:4` Editorial + Crossfade Suave + Bolinhas `>= 1` Cor ([`ProductCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.tsx) & [`ProductCard.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.module.css)):** moldura `.carouselContainer` migrada de `9:16` para **`aspect-ratio: 3 / 4`** (elimina ~210px de espaço morto no Técnico e traz o bloco `.info` para a primeira dobra); adicionada camada dedicada de crossfade suave (`opacity 0.32s`) no hover Frente ⇄ Costas sem pulo; bolinhas exibidas a partir de **1 cor** (`colors.length >= 1`) mantendo diagramação uniforme.
    *   **Separação Automática na Grade (`3:4` Biblioteca × `9:16` Atelier/Instagram) + Árvore R2 em 4 Fases + 3 Subpastas ([`productGrid.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/productGrid.ts), [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx), [`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts), [`associate/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/media/associate/route.ts) & [`MediaLibraryClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/MediaLibraryClient.tsx)):**
        *   R2 estruturado em `01-inicial/`, `02-intermediaria/`, `03-final/`, `04-aplicada/` + **`05-grade/{codigo}/`** dividido em **`producao/`** (`A3 300 DPI`), **`biblioteca/`** (`3:4` `900×1200` + `1:1` + Quadro A3) e **`atelier/`** (`9:16` `900×1600` Stories/Reels Instagram);
        *   Ponte 1-Clique (`⚡ Vitrine`) e Vínculo de Pasta priorizam `3:4` no Card da Vitrine (retrocompatível com `9:16`); abas da Biblioteca renomeadas para **`Atelier · Instagram` | `Biblioteca` | `Produção · Dimona`**.
    *   **Extirpado Default Legado `Preto/Branco` ([`actions.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/grid-manager/actions.ts)):** novos cards manuais no Grid Manager não criam mais variante falsa `Preto` (as cores reais entram via Grade/Ponte 1-Clique ou cadastro explícito).
*   **🎨 UNIFICAÇÃO DO PALCO (`DEPTO 07`) — FIM DA ABA TRATAMENTO + 5 CARDS RETRÁTEIS + MODO `[ QUADRO ]` (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **Fim do Mini-Palco/Aba de Tratamento ([`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx)):** IA, Tipográfico, Importação e Recuperar Arte Inicial agora vão **direto para o Palco grande** (`studio`), enxugando o menu superior para `Origem ➔ (Prompt/Tipográfico) ➔ Palco (Quadro | Técnico | Artístico) ➔ Grade`.
    *   **5 Cards Retráteis + 3ª Chave `[ Quadro ]` ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`studioCanvasPhysics.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/studioCanvasPhysics.ts)):**
        *   Adicionada chave **`[ Quadro ]`** no topo do Palco (`[ Quadro ] · [ Técnico ] · [ Artístico ]`) com prancha A3 transparente em tamanho máximo (`496×716`, razão exata `29×42 cm`), fundo xadrez de estúdio e download direto **`Baixar Quadro A3 (300 DPI)`**;
        *   Todos os controles de **Identidade** (`Nome da Arte` + código `A001..` + `Salvar/Renomear` + `+ Nova Arte` + `Salvas (N)`), **Origem** (`Criar com IA`, `Recriar Prompt`, `Criar Frase (IA / Fontes)`, `Importar Arquivo` 1-clique e `+ Texto no Palco`) e **Tratamento** (`Remover Fundo (IA)`, `Suavizar Bordas`, `P&B Alto Contraste`, `Upscale 300 DPI`, `Regerar / Reajuste Criativo IA`, `Remover Fundo Claro`, `Inverter p/ Malha Escura`) unificados no **Card `1 · Arte Inicial`** (exibindo `A00X · Nome da Arte` no cabeçalho mesmo quando recolhido) — **eliminada a tela intermediária `1 · Origem da Arte`**: o `Depto 07` agora abre direto no Palco com menu superior enxuto (`1 · Palco` | `2 · Grade de Produtos`).
    *   **Nitidez Fotográfica no Canvas (`Mipmap 2×` + `imageSmoothingQuality: 'high'`) & Favicon Oficial `"ava"` (`npx tsc --noEmit` — 0 ERROS) ✅:**
        *   Implementado downsampling progressivo por metades com cache `WeakMap` em [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) (curvas 300 DPI lisas como no visualizador do Linux, 60 FPS sem lentidão) + rótulo atualizado para `3:4 · Vitrine`;
        *   Substituído o favicon padrão pelo **`"ava"` branco oficial na bolinha preta** em [`src/app/favicon.ico`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/favicon.ico), [`src/app/icon.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/icon.png), [`src/app/apple-icon.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/apple-icon.png) e matriz `1024×1024` salva em [`LOGO_AVA_BOLINHA_PRETA_BRANCO_1024.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/LOGOS/LOGO_AVA_BOLINHA_PRETA_BRANCO_1024.png).
*   **🎯 PRÓXIMAS TAREFAS (Para o retorno logo mais):**
    1. **Testar produto completo `Frente e Costas` na Vitrine** (lembrar de marcar **`Frente e Costas`** antes de `Gerar Grade` ➔ `⚡ Vitrine`) para validar ao vivo: eixo gêmeo Frente ⇄ Costas sem pulo + crossfade suave + proporção `3:4` + bolinhas reais da Estonada + Código AVA + árvore R2 `05-grade/{codigo}/{producao|biblioteca|atelier}/`.
    2. **Continuar revisão cirúrgica dos Cards Retráteis do Palco (`Depto 07`):** já passamos por `1 · Arte Inicial` e `2 · Peça & Modelo` ➔ revisar **`3 · Camadas`**, **`4 · Aparência da Camada`**, **`5 · Física do Tecido`** e explicitar a 4ª fase **`Arte Aplicada`** na bandeja `SavedMockupsTray`.
    3. **Ativar 1 Chave PIX na conta PJ da AVA no Mercado Pago** (*Área Pix ➔ Minhas chaves*, CNPJ `55.197.681/0001-11` ou aleatória) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) ➔ Google 2FA + virada do Bling (`Homologação ➔ Produção`).
    4. **Conversar sobre a `StarINK` & revisar as 5 Pranchas (`docs/SaaS/PRANCHA_01..05.pdf`)** ➔ sinal verde para **Fase 1 do Degrau 1 (`Store` + `store_id` + backup PostgreSQL)** + **INPI (`946421552`) & JUCEES** (BuscaWeb + CNAEs `6203-1/00` e `6311-9/00`).
    5. **Conectar OpenRouter (pré-pago ~US\$ 10 sem auto-recarga)** no `/api/studio/ai` e agentes da AVA + **Sessão Especial Instagram** + Kit Etiqueta Interna Dimona (`8×8 cm` Cinza Prata) & amostras.

---

### Histórico da Madrugada (28–29/12/2026 · Sessão com Tripoint · Palco 4 Cards Expansíveis · Padrão Editorial Branco Puro · Limpeza Geral R2 · Blueprint 4 Fases + `QUADRO`)

*   **🎨 REDESIGN DO PALCO (`DEPTO 07`) — 4 CARDS EXPANSÍVEIS PADRÃO COCKPIT + DEMOCRATIZAÇÃO DE RECURSOS (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **4 Cards Expansíveis com Abertura Livre ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx), [`LayerPanel.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/LayerPanel.tsx) & [`marketing-studio.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/marketing-studio.module.css)):**
        *   **Regra geral soberana:** todos os cards expansíveis sempre iniciam **recolhidos**, com abertura livre, visual 100% fiel ao Cockpit (bandejas em alumínio anodizado prata, bordas `0px`, `min-height: 50px`, corpo em porcelana acetinada) e **centralizados verticalmente** ao lado do Palco (`.studioAccordionStack`).
        *   **Card 1 (`1 · Peça & Modelo`) limpo e padronizado:** ordem enxuta (`Fornecedor + Modelo` ➔ `Frente / Costas` alinhados à esquerda sem título ➔ `Modelo` editorial exclusivo no Artístico ➔ `Cores` ➔ `Tamanhos`), com medida padrão única `.studioChipBtn` (`28px` de altura) para todos os chips do Mockup.
        *   **`Modo de Mesclagem` ativo nos 2 modos:** agora renderiza de verdade sobre a camiseta 4K limpa do Técnico (sem interferência de dobra/luz do Artístico) e segue sincronizado ao alternar para o Artístico (`Física do Tecido` visível nos dois, atuando no Artístico).
        *   **Escala proporcional em tempo real (`100%` ➔ `5%`):** toda arte importada nasce em `100%`; cabeçalho do Card `3 · Aparência da Camada` mostra o `%` ao vivo ao puxar as alças (mesmo recolhido) + slider preciso **`Tamanho: XX%`** no topo do Card 3.
        *   **Seletor explícito `Estampa na Grade / Produção: [ Só Frente ] [ Frente e Costas ]`** acima da barra de aprovação (com `Limpar Palco` à esquerda e `Baixar Mockup` depois), garantindo controle absoluto do que vai para Biblioteca e Produção/Dimona (`R$ 55` vs `R$ 73`).
*   **🛡️ BLINDAGEM DEFINITIVA DE `UNIFICAR / DESUNIFICAR` + `CTRL+Z` + `ENVIAR PARA O PALCO` + NITIDEZ 300 DPI DO QUADRO A3 ✅:**
    *   **Cache em memória (`loadedBaseImgCacheRef`) + carregamento à prova de CORS para URLs R2 (`?_cors=1` fallback):** `Unificar Camadas` agora é atômico (pré-carrega `unifiedImg` antes de alterar camadas + `try/catch`); `Desunificar` e `Ctrl+Z` restauram a `BASE` instantaneamente em 0ms da memória com `preFlattenSnapshotBySide` sincronizado no Undo/Redo.
    *   **Fix `Enviar para o Palco`:** incluído `artLoadedTick` no `useEffect` de `renderToStageCanvas()` para a arte aparecer imediatamente sem precisar trocar de cor.
    *   **Fix Mockup Técnico distorcido & Costas na Grade:** `getPrintBoxForSide(side, effectiveMode)` respeita o modo de cada render + `hasBackAnything` detecta Costas de qualquer origem.
    *   **Fix Nitidez do Quadro A3 `1:1` (`renderQuadro1x1DataUrl`):** artes únicas (ex.: só a Logo `AVA Sem Limites` reduzida na camisa) agora geram o Quadro `1:1` direto da matriz 300 DPI original (teto `2400px`) e composições multicamadas renderizam em `3508×4961` nativo (zero serrilhado!) + **contraste automático de fundo** (`#18181B` para artes claras/brancas; `#FFFFFF` para artes escuras).
    *   **Enquadramento `9:16` e `1:1` + Fundo Branco Puro (`#FFFFFF`):** removida faixa branca morta nos `9:16` Artísticos (*cover* total 900×1600), Técnico centralizado sobre `#FFFFFF`, e `.productImage` em [`product-details.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/product-details.module.css) ajustado para `object-fit: contain` (nunca mais corta gola na Tela de Vendas).
*   **📸 PADRÃO DE ESTÚDIO NAS 20 FOTOS EDITORIAIS (`SURFISTA` + `MOÇO` · BRANCO PURO `#FFFFFF`) ✅:**
    *   Casadas cor média (`mean`), suavidade de luz/contraste das dobras (`std`) e fundo das **10 fotos do `Modelo 2 · Moço`** aos hexadecimais exatos do **`Modelo 1 · Surfista`** (`#464747`, `#4B5564`, `#5B5D51`, `#8D684C`, `#5E545B`) via máscara cirúrgica inter-cores.
    *   Fundo amarelado (`#E4E0D5`) e vinhetas de borda limpos para **Branco Puro `#FFFFFF`** em todas as **20 fotos editoriais** (`Surfista` + `Moço`, backups preservados em `docs/BACKUP_TESTES_DEZ2026/`).
*   **🗂️ BIBLIOTECA DE MÍDIAS (`/admin/media`), PRODUÇÃO (`/admin/producao`), DEPLOY & TÍTULO DA LOJA ✅:**
    *   **`/admin/media` ([`MediaLibraryClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/MediaLibraryClient.tsx), [`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts) & [`storage.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/storage.ts)):**
        *   Botão inteligente **`Zerar Coleção`** (quando 1 coleção está filtrada) / **`Zerar Tudo & R2`** (quando *Todas as Coleções* está ativo — limpa `prisma.mediaAsset` + Pastas + Grade + Artes + Prompts + Cloudflare R2 `ava/` + contador em `A001` sem precisar de SSH!); criado também [`scripts/reset_all_studio_and_r2.mjs`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/reset_all_studio_and_r2.mjs).
        *   Corrigido **Vínculo Direto ao Card** (`?selectingForProduct=...`): clicar na imagem ou em **`VINCULAR`** nas Pastas da Coleção vincula direto ao card (em vez de abrir PNG em nova aba) e abre direto na aba `Vitrine · Card`.
        *   **Mockups Técnicos (Frente e Costas)** agora incluídos também em `Atelier · Mockups` + fundo xadrez grafite médio (`#52525B/#62626B`) para miniaturas transparentes de `Arte A3 300 DPI` + botão renomeado para **`IMPORTAR MÍDIA EXTERNA`**.
    *   **`/admin/producao` ([`producao/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/producao/page.tsx)):** exibe **`Arte Frente` + `Arte Costas`** e **`Guia Frente` + `Guia Costas`** sempre que a peça tiver estampa nas Costas.
    *   **[`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh) & [`src/app/layout.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/layout.tsx):** adicionado *health-check* pós-`pm2 restart` (fim do `502 Bad Gateway` ao abrir o Firefox) e título da aba atualizado para **`AVA Sem Limites — Streetwear Conceitual`**.
*   **🔴 PONTE 1-CLIQUE `PASTA DA GRADE ➔ VITRINE` + BOLINHAS DE CORES + ZERO ZOOM NO HOVER (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **[`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts) (`PUBLISH_FOLDER_TO_VITRINE`) + [`associate/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/media/associate/route.ts) + [`MediaLibraryClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/MediaLibraryClient.tsx):** botões **`⚡ Vitrine (Artístico)`** e **`⚡ Vitrine (Técnico)`** no topo de cada Pasta da Grade — criam ou atualizam o Card automaticamente com Nome da Arte, Código AVA (`sku_master`), Preço indexado à Dimona, galeria R2 completa (ambos estilos + Costas + Quadro A3, elegendo a capa) e **exclusivamente as cores selecionadas na Grade** (preservando 100% a criação manual no Grid Manager).
    *   **[`ProductCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.tsx), [`ProductCard.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.module.css), [`product-details.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/product-details.module.css) & [`src/app/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.tsx):** bolinhas calibradas nos 5 hexadecimais oficiais da Estonada respeitando coerência de estilo (Artístico/Técnico) + hover nas Costas da cor ativa + exibição discreta do **Código AVA** + **zoom no hover removido** (Vitrine e Tela de Compra) + rodapé atualizado para **`© 2026 AVA SEM LIMITES`**.
*   **🧭 BLUEPRINT APROVADO PARA AMANHÃ — ARQUITETURA EM 4 FASES + CHAVE `QUADRO` NO PALCO:**
    > **Visão do Genera (alinhada ao final da sessão com Tripoint satisfeito):** separar claramente a criação da obra da aplicação no produto, adicionando uma 3ª chave no topo do Palco: **`[ Quadro ]` · `[ Técnico ]` · `[ Artístico ]`**.
    *   **Modo `QUADRO`:** palco limpo, grande, fundo transparente (sem camiseta), com todos os recursos multicamadas para criar a **Composição** em 300 DPI nativo (zero perda de qualidade para vender como Quadro A3 ou aplicar em qualquer peça).
    *   **As 4 Fases oficiais (clareza absoluta para AVA e `StarINK`):**
        1. **`1 · Arte Inicial`:** criar (IA / Tipográfico) ou cadastrar (importar, nomear e salvar).
        2. **`2 · Arte Intermediária`:** rascunho multicamadas no `QUADRO` para salvar, sair, voltar e continuar de onde parou.
        3. **`3 · Arte Final`:** a obra/composição aprovada e unificada em 300 DPI puro (+ protocolo SHA-256 no Jurídico — pronta para virar Quadro ou ser aplicada em múltiplas peças/lados).
        4. **`4 · Arte Aplicada`:** a `Arte Final` aplicada em uma peça no `Técnico` / `Artístico` (Frente e/ou Costas, escala `%`, cores, tamanhos, mesclagem, física) — pronta para **`Gerar Grade`**.
    *   **Atalho de simplicidade:** artes importadas já prontas podem pular direto para `Arte Final` / `Técnico` sem atrito.

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (26–27/12/2026 · Caderno das 5 Pranchas `StarINK` · Cloudflare R2 em Produção · Studio 4K + Undo + Hero Gola)

*   **📐 CADERNO ARQUITETURAL COMPLETO DO `STARINK` SAAS — 5 PRANCHAS VISUAIS EM PDF A4 (10 PÁGINAS · METODOLOGIA DE EINSTEIN) ✅:**
    *   Desenhada a planta completa *do grande para o pequeno* em **5 PDFs editoriais com diagramas vetoriais SVG**, salvos em [`docs/SaaS/`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS) ao lado do protocolo oficial INPI (`29409172369959111.pdf`):
        1. [`PRANCHA_01_BENCHMARK_MERCADO.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/PRANCHA_01_BENCHMARK_MERCADO.pdf) — *Shopify (Monólito Modular + Pods + `shop_id`), Printify/Printful/Gelato, Reserva Ink/Montink e as 5 Leis de Ouro*;
        2. [`PRANCHA_02_PLANTA_LOGICA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/PRANCHA_02_PLANTA_LOGICA.pdf) — *4 Camadas, 6 Pilares do Motor, Fronteira Plataforma vs. Tenant, Modelo de Dados Mestre (`Store` + `CreditLedger`) e `brandConfig`*;
        3. [`PRANCHA_03_HARDWARE_ESCALA_VERTICAL.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/PRANCHA_03_HARDWARE_ESCALA_VERTICAL.pdf) — *Escada de 1 a 5.000+ lojas, custos reais por degrau, 4 gargalos (R2, PgBouncer, Redis/BullMQ, SSL) e Anatomia do Pod #1*;
        4. [`PRANCHA_04_BLINDAGEM_MULTITENANT.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/PRANCHA_04_BLINDAGEM_MULTITENANT.pdf) — *5 Muralhas de Isolamento (Sessão/RBAC, API Guard, Prisma+RLS, Cofre AES-256-GCM e Buckets Privados) + 6 vetores de ataque neutralizados*;
        5. [`PRANCHA_05_PONTE_EINSTEIN_LINCOLN.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/SaaS/PRANCHA_05_PONTE_EINSTEIN_LINCOLN.pdf) — *Recorte cirúrgico do Degrau 1 (4 Fases) + inventário dos ~75% já prontos na AVA + Linha do Tempo Macro*.
*   **☁️ CLOUDFLARE R2 (`sinkando@gmail.com` · `$0/mês` · 10 GB GRÁTIS + ALERTA `$5`) ATIVADO & OPERANDO EM PRODUÇÃO ✅:**
    *   Criados os 2 buckets multi-tenant (**`starink-public`** com URL pública + CORS + **`starink-private`** para matrizes 300 DPI protegidas) e token **`starink-app`** configurado no `.env` local e injetado automaticamente pelo [`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh) na VPS Contabo.
    *   Criado o módulo central multi-tenant [`src/lib/storage.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/storage.ts) (`/{store_id}/{pasta}/{arquivo}` com fallback seguro local) e plugado no Studio, Agente Tipográfico, Biblioteca de Mídias e [`next.config.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/next.config.ts) (`**.r2.dev`, `cdn.star-ink.com.br`).
    *   **Separação das 3 Pastas R2 & 3 Listas no Cockpit:** `ava/01-inicial/` (**`Artes Iniciais Salvas`**), `ava/02-intermediaria/` (**`Artes Intermediárias Salvas`**), `ava/03-final/` (**`Artes Finais Salvas`**) e `ava/04-grade/` (Grade) — **validado ao vivo** com a Arte Intermediária `A004` (Beija-Flor) aparecendo direto em `starink-public/ava/`!
*   **🎨 EVOLUÇÕES DE ELITE NO PALCO, PRODUÇÃO, BIBLIOTECA & VITRINE (`npx tsc --noEmit` — 0 ERROS) ✅:**
    *   **`↶ Desfazer (Ctrl+Z)` & `↷ Refazer (Ctrl+Shift+Z / Ctrl+Y)` — 15 Passos ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** histórico automático com debounce (350ms) agrupando arrastes e sliders, com botões sempre visíveis no topo do Palco.
    *   **Nova Camiseta Técnica Mestre 4K RGBA (Frente + Costas) + Calibração Gêmea Estonada G (`55×72 cm`):** gerados no Magnific em `3504×4672 px` (zero sombra) antes do vencimento da assinatura e recortados em PNG RGBA borda navalha ([`AVA_Mockup_Mestre_4K_Frente_RGBA.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Mockup_Mestre_4K_Frente_RGBA.png) & [`AVA_Mockup_Mestre_4K_Costas_RGBA.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Mockup_Mestre_4K_Costas_RGBA.png)); tracejado `dimona_a3` calibrado a exatos **4 dedos abaixo da ribana (`front.y = 194`, `196×284 px`)** em [`supplierTemplates.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/supplierTemplates.ts) ficando 100% gêmeo ao Artístico; **Etiqueta Interna `~6,5 cm` em Cinza Prata (`#BDBDBD` — Kit único Dimona para escuro e claro)** centralizada abaixo da costura (`labelTopY = 104`).
    *   **Fix do Loop de Cores no Modo Artístico (`Gerar Grade`):** `drawScene` agora recebe `forceColorCode` + `ensureEditorialAssetLoaded` pré-carregando as 5 fotos editoriais reais antes de renderizar a Grade.
    *   **Banner Hero Panorâmico Macro da Gola ([`hero-gola-ava-prata.jpg`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/HERO/hero-gola-ava-prata.jpg) · `2230×705 px` · sem halftone):** plugado como 4º slide no [`HeroSlideshow.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/HeroSlideshow.tsx) (Off-White Natural + logo Prata reduzida com respiro generoso — validado ao vivo em `avasemlimites.com.br`!).
    *   **`/admin/producao` ([`producao/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/producao/page.tsx)):** botão **`JSON Dimona`** abrindo payload formatado em nova guia + botão **`Limpar Grade ×`** (zera SKUs + pasta + arquivos no R2).
    *   **`/admin/media` ([`MediaLibraryClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/MediaLibraryClient.tsx)):** **Navegador Visual das Pastas da Coleção** (`Atelier · Artístico`, `Vitrine · Card`, `Produção · Dimona`) com botão **`EXCLUIR`** individual em cada imagem + **`Excluir Pasta ×`**.
*   **💳 GOVERNANÇA FINANCEIRA, IA & CONTRATO SOCIAL:**
    *   **Magnific Web (`sinkando@gmail.com`) CANCELADO E CONFIRMADO ✅** (`Canceled · Active until December 27, 2026`).
    *   **Chaves AI Studio removidas pelo Genera** para evitar cobranças surpresa do Google Cloud ➔ **OpenRouter (créditos pré-pagos sem mensalidade / auto-recarga desligada + `usage.cost` por chamada)** mapeado como motor unificado definitivo (LLMs + 70+ modelos de imagem) para a AVA e para o `CreditLedger` do `StarINK`.
    *   **CNAEs SaaS da `STAR INK LTDA` (JUCEES):** alinhados **`6203-1/00`** (principal — SaaS), **`6311-9/00`** (hospedagem/AIaaS) e **`6209-1/00`** (suporte/manutenção) casando 100% com o INPI Classe 42 (`946421552`).
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Revisar/debater as 5 Pranchas (`docs/SaaS/PRANCHA_01..05.pdf`)** com o Genera após leitura calma ➔ sinal verde para iniciar a **Fase 1 do Degrau 1 (`Store` + `store_id` + backup PostgreSQL)**.
    2. **Conectar OpenRouter (crédito pré-pago ~US\$ 10 sem auto-recarga)** no `/api/studio/ai` e agentes da AVA para voltar a gerar imagens/textos com custo controlado e `usage.cost` pronto para o `StarINK`.
    3. **Deploy do último ajuste (`hero-gola-ava-prata.jpg`)** *(ato soberano do Genera)* + concluir a Grade da `A002 · meninos` com o `Modelo 2 · Moço` (validando as 5 cores reais distintas na Biblioteca e Vitrine).
    4. **INPI (`946421552`) & JUCEES:** cadastrar processo em *"Meus Pedidos"* no BuscaWeb + consultar `Dr. Lex`/contador sobre os CNAEs `6203-1/00` e `6311-9/00` na alteração da `STAR INK LTDA`.
    5. **Ativar Chave PIX PJ no Mercado Pago** ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Dimona) + **Kit Etiqueta Interna `8×8 cm` (Cinza Prata Pantone Cool Gray 4/5)** + retorno do Tripoint pós-virada (aprovação da `A004` Beija-Flor!).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (25–26/12/2026 · Noite/Madrugada · Nascimento do `StarINK` SaaS)

*   **🚀 DEFINIÇÃO SOCIETÁRIA & PROTOCOLO OFICIAL DO `STARINK` SAAS NO INPI (CLASSE 42) ✅:**
    *   **Separação Societária Soberana:** **`StarINK`** (SaaS / Hub Multi-Lojas PoD *White-Label*) é **100% do Genera** (Armando Sinkovitz); **`AVA Sem Limites`** (4 sócios) opera como **Cliente Fundador / Loja #1 (`store_id = 'ava'`)**. Como o `StarINK` virou o nome oficial do SaaS, uma nova marca própria futura será criada para servir de Loja #2 (`store_id #2`).
    *   **Domínio confirmado:** `star-ink.com.br` (com reserva vinculada de `starink.com.br`) ativo em nome de Armando Sinkovitz no Registro.br e já hospedado na Contabo.
    *   **Logo Oficial `STARINK` (100% `BraveEmber` — fonte extraída do `LOGO.psd`):** geradas as artes definitivas mantendo o `S` deitado grandão + barra horizontal + `STAR` (preto/branco) + `INK` (vermelho `#FF0000`) em `BraveEmber`:
        *   **Fundo Branco (INPI `945×945 · 300 DPI · JPG`):** [`LOGO_STARINK_CLASSICA_BRAVE_INPI_945x945_300DPI.jpg`](file:///home/artz/Documentos/Antigravity/Star-Ink/public/LOGO/ARTE_FINAL/LOGO_STARINK_CLASSICA_BRAVE_INPI_945x945_300DPI.jpg) + matriz PNG `1080×1080`.
        *   **Fundo Preto (`PNG 1080×1080` + `JPG 945×945 · 300 DPI`):** [`LOGO_STARINK_CLASSICA_BRAVE_FUNDO_PRETO.png`](file:///home/artz/Documentos/Antigravity/Star-Ink/public/LOGO/ARTE_FINAL/LOGO_STARINK_CLASSICA_BRAVE_FUNDO_PRETO.png).
    *   **Protocolo Oficial INPI — Classe `NCL(13) 42` (Mista · `STARINK`) CONCLUÍDO ✅:**
        *   **Nº do Pedido (Processo):** **`946421552`** · **Protocolo:** **`850260684230`** (`26/12/2026 às 04:41:20`) · **Titular:** Armando Sinkovitz (CPF — pronto para transferir à `STAR INK LTDA` após inclusão dos CNAEs de SaaS `6311-9/00` e `6203-1/00`).
        *   **GRU PIX Paga:** **`29409172369959111`** (`R$ 440,00` — taxa unificada já cobrindo depósito + concessão + 10 anos).
        *   **8 Serviços reivindicados (`NCL(13) 42`):** `Software como serviço [saas]`, `Plataforma computacional como serviço [paas]`, `Inteligência artificial como serviço [AIaaS]`, `Hospedagem de websites`, `Hospedagem de servidores`, `Programação de computador [informática]`, `Desenvolvimento de software no âmbito de publicação de software` e `Manutenção de software de computador`.
        *   **PDF Oficial Assinado pelo INPI salvo em:** [`Star-Ink/docs/INPI/29409172369959111.pdf`](file:///home/artz/Documentos/Antigravity/Star-Ink/docs/INPI/29409172369959111.pdf).
*   **🧭 DECISÕES DE FIM DE ANO & MODELO PILOTO:**
    *   **Retorno do Tripoint (`Moça 01` piloto):** não gostou da estética da *japinha* para a AVA; Genera guardou o piloto de 7 fotos para uma futura marca própria. Tripoint viajou com a família para **Regência** até a virada do ano.
    *   **Magnific Web (`sinkando@gmail.com`):** Genera cancelando a assinatura teste pessoal agora antes do vencimento (`27/12/2026`).
    *   **Mapeamento Financeiro & Fomento ES:** estudados múltiplos de valuation SaaS Brasil (`4×–10× ARR`), modelo de 4 motores de receita (Assinatura + Créditos IA ~90% margem + Ativos/White-Label + Rebate PoD) e linhas de fomento capixabas (**FAPES Centelha / Nova Economia Capixaba**, **Finep**, **FUNSES** e **Lei do Bem**).
*   **🗺️ PLANO APROVADO DE FIM DE ANO — DEGRAU 1 (`STARINK` MULTI-TENANT + PAINEL *WHITE-LABEL*):**
    > **Por que agora (recesso até a virada do ano):** com a AVA ainda fechada em fase de validação interna e o Tripoint em Regência, implantar `Store` + `store_id` + *White-Label* agora permite validar a **AVA Sem Limites** e o **Motor `StarINK`** numa única passada — com zero impacto perceptível para os sócios da AVA (`store_id = 'ava'`).
    *   **Pré-requisito obrigatório:** Backup completo do PostgreSQL local e VPS antes de alterar o schema.
    *   **Fase 1 — Banco & `Store` (`Prisma`):** criar tabela `Store` (`id`, `slug`, `domain`, `name`, `brandConfig` JSON) e adicionar `store_id` (default `'ava'`) nas tabelas principais (`Product`, `Collection`, `Artwork`, `Order`, `MediaAsset`, `SiteSettings`, `CategoryMarginRule`), preservando 100% dos dados atuais da AVA.
    *   **Fase 2 — Motor de Isolamento (`resolveStore`):** helper central que identifica a loja pelo domínio (`Host`) na Vitrine e pela sessão no `/admin`, aplicando o filtro `where: { store_id }` nas APIs.
    *   **Fase 3 — Painel *White-Label* + Chave Super-Admin:** `/admin` passa a renderizar **Logo, Nome e Cor de Destaque** vindos do `brandConfig` da loja logada; sócios da AVA veem exclusivamente a **AVA**; Genera (Super-Admin) ganha seletor discreto no topo para alternar entre `AVA Sem Limites` e futura `Loja #2 (Teste)`.
    *   **Fase 4 — Validação Dual-Store:** validar na mesma instância (`AVA` 100% intacta + `Loja #2` de demonstração isolada). *(Escopo estrito: NÃO abrir ainda cadastro self-service, cobrança recorrente nem Cloudflare R2 nesta etapa.)*
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Detalhar e executar a Fase 1 do Plano Multi-Tenant (`StarINK` Degrau 1)** — começar pelo backup do banco e mapeamento arquivo por arquivo antes de editar código.
    2. **Cadastrar processo INPI `946421552` (`STARINK` Classe 42)** em *"Meus Pedidos"* no BuscaWeb do INPI (para receber alertas semanais da RPI) + copiar `29409172369959111.pdf` para a pasta `02_JURIDICO_E_COMPLIANCE/INPI/` quando reorganizar os arquivos da `Star-Ink`.
    3. **Consultar o `Dr. Lex` (com o PDF atualizado da Receita Federal)** sobre os CNAEs de SaaS (`6311-9/00`, `6203-1/00`) antes do novo protocolo da Alteração Contratual da `STAR INK LTDA` na JUCEES *(lembrar do prazo rígido de 30 dias após eventual exigência na JUCEES!)*.
    4. **Deploy local ➔ VPS Contabo** *(ato soberano do Genera)* levando a blindagem do Snapshot (`AvaMockupStudio.tsx`) + ajustes seguintes.
    5. **Ativar Chave PIX na conta PJ do Mercado Pago** (*Área Pix ➔ Minhas chaves*) ➔ **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Conferência Dimona).
    6. **Reta final AVA (pós-virada com Tripoint):** ajuste Costas `1:1` na Biblioteca de Mídias + Kit de Etiqueta Interna Dimona (`8×8 cm`) + amostras (`Oversized 220g`, `Estonada Baby Look`, `Regata Masculina Quality`) + Google 2FA no Cofre ➔ Virada do Bling (`Homologação ➔ Produção`).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (25/12/2026 · Natal · Tarde/Noite)

*   **🛡️ BLINDAGEM DO SNAPSHOT `UNIFICAR / DESUNIFICAR` CAMADAS ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)) ✅:**
    *   Fluxo principal (`Unificar Camadas` ➔ `Desunificar`) validado ao vivo pelo Genera sem erros; corrigidas 3 brechas cirúrgicas de transição:
        1. `preFlattenSnapshotBySide` agora é zerado automaticamente quando chega nova Arte Inicial (`artworkImageUrl` / `backArtworkImageUrl`);
        2. `handleRestoreAppliedMockup` (`Carregar no Palco`) limpa qualquer snapshot antigo para nunca vazar `Desunificar` de outra arte;
        3. `handleUnflattenActiveSideLayers` recarrega `logoImgRefs.current[activeSide]` caso o snapshot contenha 2ª Camada (`logoLayer`).
    *   Validado com `npx tsc --noEmit` (**0 erros**).
*   **📄 DOCUMENTAÇÃO OFICIAL DA ÁRVORE DE PASTAS & FORMATOS ([`MAPA_PASTAS_FORMATOS_AVA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/ROTAS%20%26%20PASTAS/MAPA_PASTAS_FORMATOS_AVA.pdf)) ✅:**
    *   Auditada a arquitetura viva (`productGrid.ts`, `product-grid/route.ts`, `AvaMockupStudio.tsx`) das **3 subpastas de links** (`1 · Produção (Dimona)`, `2 · Vitrine (Card)` com `cardData`, `3 · Atelier (Mídias)`) e a matriz completa dos **9 formatos/slots** (`A3 300 DPI`, `9:16`, `1:1`, Quadro A3, Lookbook).
    *   Gerado PDF editorial A4 salvo em [`docs/ROTAS & PASTAS/MAPA_PASTAS_FORMATOS_AVA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/ROTAS%20%26%20PASTAS/MAPA_PASTAS_FORMATOS_AVA.pdf) ao lado de [`MAPA_ROTAS_API_AVA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/ROTAS%20%26%20PASTAS/MAPA_ROTAS_API_AVA.pdf).
    *   Mapeado ajuste futuro: incluir `mockupBack1x1Url` e `artisticBack1x1Url` (Costas `1:1`) no agregador `buildMediaLibraryEntriesFromGrid` da subpasta `Vitrine (Card)`.
*   **🔍 AUDITORIA DO CATÁLOGO DIMONA (`SILK DIGITAL HD` VS. `DTF`) ✅:**
    *   Confirmado no [`Catalogo_Oficial_Dropsimples_Dimona.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Catalogo_Oficial_Dropsimples_Dimona.pdf) que as Regatas Dry-Fit (Págs. 34–35) são **DTF** por serem `92% poliéster` (DTG só fixa em 100% algodão).
    *   Confirmados os modelos **100% Algodão em `Silk Digital HD` (zero DTF)**: **Estonada Masculina/Feminina (170g · Págs. 24–25)**, **Oversized Unissex (220g · Pág. 27 · R$ 83,90)**, **Regata Masculina Quality (165g · Pág. 13)**, **Cropped Feminino (Pág. 12)** e **Infantil (2–14 anos)**. Regata Feminina 100% algodão não existe na Dimona Dropsimples.
*   **📸 PILOTO DE MODELOS PROPRIETÁRIOS AVA (`Moça 01` · 7 FOTOS `3:4`) + DECISÃO SOCIETÁRIA COM TRIPOINT ✅:**
    *   Definida taxonomia oficial de modelos sem ambiguidade: **6 Blocos** (`Menino` · `Menina` · `Moço` · `Moça` · `Senhor` · `Senhora`) + cor mestre **Cinza Claro Estonado (`#C4C4C4`)** sobre fundo `#FEFCF5` (recoloração limpa tanto para tons escuros quanto claros) + regra do cabelo (curto acima dos ombros ou coque alto, 100% livre da estampa) + óculos escuros *slim* Balenciaga + calça cargo preta lavada.
    *   Geradas **7 fotos piloto de altíssima consistência** da `Moça 01` (`Frente Neutro`, `Costas Neutro`, `Frente Mão no Bolso`, `Costas Mão no Bolso 180°`, `Frente Mão nos Óculos`) via Magnific Web (`Google Nano Banana 3` + `Retouch with prompt` + `Change camera 180°`) gastando apenas **380 créditos** (provando que 180–240 fotos cabem em 1 assinatura mensal de R$ 86,00), salvas em [`public/imagens/AvaNovaEra/MODELOS/Moça01`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/MODELOS/Moça01).
    *   **Governança (Decisão do Genera):** enviou as 7 imagens piloto ao **Tripoint** (responsável pelos Deptos 07/08) para ele avaliar se a AVA assina 1 mês de Magnific para produzir o elenco completo ou se prefere produzir via GPT. Genera cancela sua assinatura teste pessoal (`sinkando@gmail.com`) antes do vencimento em **27/12/2026**.
*   **🧭 CURADORIA DE `antigravity-skills` (GITHUB) ✅:**
    *   Alinhada a diferença entre `SKILL.md` local (curado e auditável) vs. `npx` (instalador ou MCP/CLI executável). Decisão: não instalar packs gigantes genéricos (que conflitam com CSS Modules / zero Tailwind); criar skills proprietárias sob medida quando chegarmos na fase dos Agentes.
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Cancelar assinatura teste pessoal do Magnific Web (`sinkando@gmail.com`)** até **26/12/2026** (vence `27/12/2026`, R$ 86/mês).
    2. **Deploy local ➔ VPS Contabo** *(ato soberano do Genera)* levando a blindagem do Snapshot (`AvaMockupStudio.tsx`).
    3. **Ajuste fino na Grade / Biblioteca de Mídias:** incluir Costas `1:1` (`mockupBack1x1Url` / `artisticBack1x1Url`) na subpasta `Vitrine (Card)` + avaliar navegador visual das 3 subpastas no `Depto 08`.
    4. **Ativar Chave PIX na conta PJ do Mercado Pago** (*Área Pix ➔ Minhas chaves*) para liberar o botão PIX no Checkout Pro e realizar a **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Conferência Dimona).
    5. **Retorno do Tripoint sobre o Elenco de Modelos (`Moça 01` piloto)** + **Kit de Etiqueta Interna Dimona (`8×8 cm`)** + amostras de **`Oversized 220g`**, **`Estonada Baby Look`** e **`Regata Masculina Quality`**.
    6. **Reta final de produção:** Google 2FA (`avasemlimites@gmail.com`) no Cofre ➔ Virada do Bling (`Homologação ➔ Produção`) ➔ Política de Carrinho Abandonado (`Depto 05 SAC` / `Depto 06 Vendas`).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (22–23/12/2026 · Tarde/Noite/Madrugada · Sessão com Tripoint)

*   **🔥 FASE 1 & FASE 2 CONCLUÍDAS (MADRUGADA 23/12/2026 · `npx tsc --noEmit` + `npm run build` — 0 ERROS) ✅:**
    *   **Renomear em Cascata (`1 Código = 1 Nome` em 100% do ecossistema — [`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts), [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx), [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** ao confirmar **`Renomear`** no topo (ex.: `A002` `meninos` ➔ `Amigos... para sempre!`), o backend propaga automaticamente para Registro Mestre, Artes Iniciais, Artes Intermediárias e Finais do Palco, Grade de Produtos, Prompts de Escrita, Biblioteca de Mídias e Vitrine Pública (`prisma.product`) — e atualiza a bandeja do Palco instantaneamente via evento `ava:artwork-renamed` sem precisar de F5.
    *   **Palco Reorganizado em 4 Blocos por Categoria + Escopo Estrito por Camada Selecionada ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):**
        1. **`1 · Peça & Modelo`** (Fornecedor/Modelo ou Modelo Editorial + Frente/Costas + Cores + Tamanhos);
        2. **`2 · Camadas`** (`LayerPanel` estilo Photoshop com pilha unificada e `↑ ↓` incluindo `BASE`);
        3. **`3 · Aparência da Camada`** com selo **`Editando: [Camada]`** — Cor, Opacidade, Moldura & Degradê das Bordas e Modo de Mesclagem atuam **exclusivamente** na camada selecionada (removido comportamento global indesejado);
        4. **`4 · Física do Tecido (Global)`** (exclusivo Modo Artístico: Dobra/Relevo, Luz & Sombra, Absorção da Tinta).
    *   **`Unificar Camadas` / `Desunificar` Reversível (com auto-exclusão do snapshot — [`LayerPanel.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/LayerPanel.tsx) & [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** guarda snapshot por lado antes de unificar; ao clicar em **`Desunificar`**, restaura as camadas separadas e deleta o snapshot automaticamente *(⚠️ Genera reportou problema no Snapshot ao testar às 02:55 — pendente diagnosticar e corrigir como prioridade #1 amanhã)*.
    *   **Fixes pós-teste ao vivo da madrugada ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** reativação automática de `placement.front.enabled` quando nova Arte Inicial chega do Tratamento; Bloco 3 (`Cor`, `Opacidade`, `Moldura & Degradê`) **sempre visível** tanto no Técnico quanto no Artístico; pré-carregamento paralelo dos Modelos Editoriais + `lastEditorialAssetRef` eliminando o flash do Técnico ao entrar no Artístico ou trocar de modelo.
    *   **Subpastas Automáticas na Biblioteca de Mídias + Preço Automático Indexado ao Custo Dimona ([`productGrid.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/productGrid.ts), [`product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts) & [`ProductGridGallery.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductGridGallery.tsx)):**
        *   Fórmula pura `calculateAutoRetailPriceBrl(cost, 2.5)` = `Math.round((cost * 2.5) / 10) * 10` (múltiplo de R$ 10,00 sem finais `x,99`: `R$ 55 ➔ R$ 140,00`; `R$ 73 ➔ R$ 180,00`), exibida na Grade e pronta para a Calculadora do Financeiro.
        *   Ao gerar a Grade (`UPSERT_GRID_ITEMS`), cataloga automaticamente em `ava_collection_media_library_v1` as **3 subpastas de links** dentro de `Coleção ➔ Código · Nome` (**`Produção (Dimona)`**, **`Vitrine (Card)`** com Nome/Código/Preço/Cores/Tamanhos/SKUs e **`Atelier (Mídias)`**) — **zero arquivo duplicado em disco**.
*   **🎨 `DEPTO 07 · STUDIO / PALCO` — 7 EVOLUÇÕES DE PRODUÇÃO VALIDADAS AO VIVO COM O TRIPOINT ✅:**
    *   **Ordenação Livre de Camadas (estilo Photoshop) incluindo a `BASE` ([`LayerPanel.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/LayerPanel.tsx) & [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** a camada **`BASE` (`Arte Principal`)** agora tem setas **`↑` / `↓`** na pilha unificada (`baseLayerIndexBySide`), permitindo colocar qualquer `+ Imagem` ou `+ Texto` à frente ou atrás da `BASE`, com reflexo 100% consistente no Palco Técnico, Artístico, clique/arraste, Prancha A3 300 DPI, Grade e salvamento.
    *   **Fix crítico no botão `+ Texto` ([`layerRenderer.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/layerRenderer.ts)):** corrigido loop infinito de carregamento de Google Fonts (`readyGoogleFonts` + fila deduplicada `pendingGoogleFontCallbacks`) que congelava a aba do navegador ao adicionar camada de texto.
    *   **Live Font Hover Preview no Agente Tipográfico ([`TypographicAgentCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/TypographicAgentCard.tsx)):** substituído `<select>` nativo por lista customizada com busca rápida e **efeito hover ao vivo** — passar o mouse nas fontes atualiza o texto no Canvas instantaneamente (volta à fonte ativa se sair sem clicar).
    *   **Moldura de Recorte (`0–4 cm`) + Degradê Alpha nas 4 direções (`0–100%`) ([`studioCanvasPhysics.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/studioCanvasPhysics.ts), [`layerTypes.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/layerTypes.ts), [`layerRenderer.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/layerRenderer.ts) & [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** `applyEdgeFadeMask` (curva *smoothstep* multiplicativa `fx * fy`, cantos orgânicos, 100% transparente para fundir fotos com qualquer cor de malha Estonada), salvo individualmente por arte e exportado no PNG A3 300 DPI — **validado ao vivo pelo Genera** (foto P&B dos dois meninos abraçados na Estonada Azul Marinho!).
    *   **Kit Editorial `Modelo 2 · Moço` (10 fotos HD) + Seletor de Modelos no Palco Artístico ([`studioCanvasPhysics.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/studioCanvasPhysics.ts) & [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):** adaptado o personagem `Moço.jpeg` (`public/referencias/Personagens/`) para o padrão exato 3:4 meio-corpo + Off-White `#FEFCF5` nas **5 cores da Estonada Prime (Frente + Costas)** em `public/imagens/mockups/ava_model_moco_estonada_{chumbo,marinho,verde_musgo,marrom,uva}_{front,back}.jpg`, e criado seletor extensível **`Modelo Editorial`** (`Modelo 1 · Surfista` | `Modelo 2 · Moço`) no Modo Artístico (salvo em `editorialModelId`).
    *   **Menu Completo + Governança de `Gerar Grade` + Exclusão Direta nas Listas ([`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx), [`StudioPhaseActionBar.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/StudioPhaseActionBar.tsx), [`SavedMockupsTray.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/SavedMockupsTray.tsx) & [`ProductGridGallery.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductGridGallery.tsx)):**
        *   Todas as 6 abas (`1 · Origem` até `6 · Grade`) visíveis logo de cara ao abrir o `Depto 07`.
        *   Botão **`Gerar Grade (X SKUs)`** movido da barra superior do Palco para junto de **`Aprovadas · Arte Final`** (Grade só nasce de Arte Final aprovada); barra do Palco alinhada em 2 linhas simétricas (`Baixar Mockup` · `Limpar Palco` / `Salvar Arte Intermediária` · `Aprovar Arte Final`); aba renomeada para **`No Palco · Arte Intermediária`** e abre direto em **`Aprovadas · Arte Final`** quando não há intermediárias.
        *   Ao clicar em **`Carregar no Palco`**, sincroniza automaticamente o Nome e Código da arte no topo (e oculta `Salvar Nome` nas abas `Palco` e `Grade`).
        *   Botão **`Recuperar Arte Inicial (X)`** sempre visível com botão **`×` (excluir)** direto em cada linha da lista.
*   **🛍️ VITRINE (`/`), PÁGINA DE COMPRA (`/produtos/[slug]`) & CHECKOUT MERCADO PAGO ✅:**
    *   **100% Extensão Horizontal (Full-Bleed) ([`page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.module.css) & [`product-details.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/%5Bslug%5D/product-details.module.css)):** removidos `max-width` e sobras laterais cinzas tanto na Vitrine quanto na Página de Compra.
    *   **Correção Erro 500 ao clicar "← Voltar à loja" no Mercado Pago ([`mercadopagoClient.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/mercadopagoClient.ts) & [`pedido/retorno/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/pedido/retorno/page.tsx)):** eliminado conflito de query param `status` duplicado (`?result=approved|pending|cancelled` + `firstParam()` à prova de array/`"null"`).
    *   **Preservação da Sacola + Dados de Entrega + Botão `Continuar Comprando` ([`CartDrawer.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/CartDrawer.tsx), [`CartClearOnReturn.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/pedido/retorno/CartClearOnReturn.tsx) & [`components.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/components.module.css)):** a sacola e os dados de entrega não são mais zerados ao sair para o Mercado Pago (só limpam em `/pedido/retorno` se `approved` ou `pending` real); adicionado botão **`CONTINUAR COMPRANDO`** no rodapé do `CartDrawer`.
    *   **Diagnóstico PIX no Checkout Pro:** confirmado que o código não bloqueia PIX — para o botão PIX aparecer no Checkout Pro, basta cadastrar **1 Chave PIX** (CNPJ ou aleatória) na conta PJ da AVA no app/site do Mercado Pago (*Área Pix ➔ Minhas chaves*).
    *   Validado em todas as etapas com `npx tsc --noEmit` (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Investigar e corrigir o problema no Snapshot (`Unificar / Desunificar` Camadas)** reportado pelo Genera no teste da madrugada.
    2. **Ativar Chave PIX na conta PJ do Mercado Pago** (*Área Pix ➔ Minhas chaves*) para liberar o botão PIX no Checkout Pro e realizar a **1ª Compra Real E2E** (PIX ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ Conferência Dimona).
    2. **Novos Modelos Editoriais com o Tripoint:** gerar kits 3:4 meio-corpo Off-White (`5 cores Estonada · Frente + Costas`) a partir dos personagens em `public/referencias/Personagens/` (`Homem`, `Mulher`, `Moça`) e plugar em `EDITORIAL_MODEL_PRESETS`.
    3. **Catalogação Automática na Biblioteca de Mídias (sem duplicar arquivos — apenas links):** ao gerar a Grade no `Depto 07`, vincular automaticamente os links dos Mockups Técnicos (Frente/Costas), Artísticos e Quadro na pasta `Coleção ➔ Código + Nome da Arte` da Biblioteca de Mídias (`Depto 08 · Atelier`).
    4. **Lembrete financeiro (até 25/12):** cancelar assinatura teste do **Magnific Web** (`R$ 80/mês`, vence `27/12/2026`).
    5. **Kit de Etiqueta Interna na Gola (Dimona):** enviar PDF vetorizado (`8×8 cm`, 1 cor) de **`avasemlimites@gmail.com`** para `atendimento@camisadimona.com.br` + pedir amostra de `Regata` e `Estonada Baby Long`.
    6. **Reta final de produção:** Google 2FA (`avasemlimites@gmail.com`) no Cofre ➔ Virada do Bling (`Homologação ➔ Produção`) ➔ Política de Carrinho Abandonado (`Depto 05 SAC` / `Depto 06 Vendas`).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (20/12/2026 · Tarde)

*   **🏭 HOMOLOGAÇÃO FÍSICA & DECISÕES DE FORNECEDORES (DIMONA · YOUDRAW · RESERVA INK · MONTINK) ✅:**
    *   **Amostras físicas homologadas pelo Genera + teste de lavagem do Tripoint:** **`Estonada Prime Masculina`** **APROVADA** (continua como nova após lavagem); `Quality Masculina` (veio em DTF — malha fraca e DTF incomoda a pele), `Prime Masculina` e `Bonés` **REPROVADOS**.
    *   **Regra soberana de estampa:** **DTF banido** para estampas de peito/costas (apenas **Silk Digital HD / DTG**). Com isso, YouDraw (foco em DTF + mensalidade R$ 149–399/mês) e Dimona Pima (DTF) ficam fora do escopo; Montink confirmada como intermediária da própria Dimona; Reserva Ink confirmada com mensalidade ~R$ 799+/mês no plano topo.
    *   **Foco Verão imediato:** `Estonada Prime Masculina` (aprovada) + `Estonada Prime Feminina (Baby Long)` + testar amostra de `Regatas`.
    *   **Kit de Etiqueta Interna na Gola (Dimona):** confirmado setup único a partir de ~R$ 900 (até 2×) + R$ 2,00/peça aplicada (arte única 1 cor PDF vetorizado `8×8 cm` — enviar obrigatoriamente de **`avasemlimites@gmail.com`** para vincular à conta PJ; tamanho já vem na etiqueta lateral INMETRO).
*   **🧹 2ª GRANDE FAXINA DE CÓDIGO & SEGURANÇA — ONDAS 1 A 4 (`Brooks Lint` · `Logic Lens` · `Codebase Audit`) ✅:**
    *   **Onda 1 (Blindagem de APIs & Higiene):** criado helper central [`src/lib/adminAuth.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/adminAuth.ts) (`requireAdminSession()` ➔ `401 JSON`) e **26 rotas internas de API blindadas**; removido arquivo órfão `src/app/admin/engenharia/EngenhariaClient.tsx`; limpo `console.log` de `audioContext.tsx`; gerado mapa completo em PDF das **53 rotas internas de API** em [`docs/MAPA_ROTAS_API_AVA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/MAPA_ROTAS_API_AVA.pdf).
    *   **Onda 2 (Motor IA Semântico):** extinta rota monolítica legada `/api/atelier/magnific` (1.568 linhas) e substituída por [`src/lib/studio/ai/studioAiSearch.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/ai/studioAiSearch.ts), [`src/lib/studio/ai/studioAiGemini.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/ai/studioAiGemini.ts) e [`src/app/api/studio/ai/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/studio/ai/route.ts) (**+570 linhas de código morto removidas** + bug de timeout na `ProductGridGallery.tsx` corrigido + carregamento de imagem 100% em memória).
    *   **Onda 3 (`AvaMockupStudio` modularizado):** **-874 linhas** extraídas para [`src/lib/studio/studioCanvasPhysics.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/studioCanvasPhysics.ts), [`src/lib/studio/studioImageExport.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/studioImageExport.ts) e [`src/app/admin/marketing/studio/SavedMockupsTray.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/SavedMockupsTray.tsx).
    *   **Onda 4 (`ProductBuilderCard` & `Depto 01 Jurídico`):** **-394 linhas** de processamento Canvas extraídas para [`src/lib/studio/imageProcessing.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/imageProcessing.ts) + **-296 linhas e 10 `useState`** isolados em [`src/app/admin/juridico/DrLexCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/juridico/DrLexCard.tsx).
*   **🎯 TAXONOMIA DAS 3 FASES + CONSISTÊNCIA ESPACIAL + CÓDIGO SEQUENCIAL `A001` + EXPORTS `9:16`/`1:1`/QUADRO + BOLINHAS DE COR (ETAPAS 1 A 4) ✅:**
    *   **3 Fases Oficiais + Barra Fixa Padronizada ([`StudioPhaseActionBar.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/StudioPhaseActionBar.tsx)):** mesma geometria nas 3 interfaces (`Tratamento` · `Agente Tipográfico` · `Palco`): **`Arte Inicial`** (`Recuperar Arte Inicial` / `Salvar Arte Inicial`) ➔ **`Arte Intermediária`** (rascunho 100% editável no Palco sem protocolar no Jurídico) ➔ **`Arte Final`** (`Aprovar Arte Final` com SHA-256 + Jurídico). Bandeja abaixo do Palco dividida em 2 abas (`Em Trabalho · Arte Intermediária` e `Aprovadas · Arte Final`).
    *   **Identidade Única + Código Sequencial Automático (`A001`, `A002`, `A003`...):** `Nome da Arte / Camisa` obrigatório e único (com alerta de sobrescrever caso já exista), contador persistente `ava_artwork_code_seq_v1` no PostgreSQL e código automático somente-leitura.
    *   **Exports Padronizados `9:16` (Vitrine) + `1:1` (Compra) + `Visão Quadro A3 (1:1)` + `+ Lookbook` + Dimensionamento Real:** [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) exporta automaticamente os 6 slots por cor; [`ProductGridGallery.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductGridGallery.tsx) ganhou botão **`+ Lookbook`** (upload de foto real/externa) e faixa de **Dimensionamento Real Automático**; `Depto 04` alinhado para **`Arte / Modelo`**.
    *   **Seletor de Cor (Opção A) na Vitrine (`/`) e Tela de Compra (`/produtos/[slug]`):** bolinhas de cor + `:hover` suave `9:16` em [`ProductCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.tsx) levando `?cor=...` direto para a Tela de Compra; [`ProductGalleryColumn`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/%5Bslug%5D/ProductDetailsClient.tsx) troca toda a galeria `1:1` ao clicar em qualquer cor (incluindo `Marrom` e `Vinho Uva` da Estonada Prime).
    *   **Backup & Script Seguro de Limpeza do BD:** backup local salvo em `docs/BACKUP_TESTES_DEZ2026/backup_studio_bd_2026-12-20.json` e criado [`scripts/clean_studio_test_db.mjs`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/clean_studio_test_db.mjs) (atualizado para arquivar também `art300dpi_*` e `typo_*` sem apagar nada) — listas de teste na VPS zeradas e contador reiniciado em `A001`.
    *   **Ajustes Finais Pós-Teste ao Vivo do Genera (Noite · 20/12):**
        *   Removido badge `Sem Arte`/`Arte Pronta` e card duplicado de Identidade na Aba 1 — mantida **1 única caixa editável de Nome + `Salvar Nome` + Código `A001`** fixa no topo (com trava `checkOnly`: não consome `+1` do contador antes de existir arte física salva, e renomear *Águia ➔ Gaivota* mantém o mesmo código).
        *   Removido botão duplicado `Avançar para o Palco ➔` no `Tratamento`.
        *   Corrigida ordem padrão das abas (`1 · Origem` ➔ `2 · Prompt to Image` com **Imagem de Referência no topo** ➔ `3 · Tratamento` ➔ `4 · Palco` ➔ `5 · Grade`).
        *   **Google AI Studio (`GEMINI_API_KEY`):** projeto `Ava-Vitoria` (chave `...VD3g`) configurado no **Nível 1 com R$ 30,00 pré-pagos** e atualizado no `.env` local para liberar geração de imagens no Studio.
    *   Validado com `npx tsc --noEmit` + `npm run build` de produção (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Deploy consolidado local ➔ VPS Contabo** *(ato soberano do Genera)* + rodar `node scripts/clean_studio_test_db.mjs` na VPS se desejar zerar as listas de teste antigas (`Obra 05`, `teste 04`) começando limpo em **`A001`**.
    2. **Criar 1 produto real do começo ao fim (`A001`)** na `Estonada Prime Masculina` (`Arte Inicial` ➔ `Arte Intermediária` ➔ `Aprovar Arte Final` ➔ `Gerar Grade` ➔ Publicar na Vitrine) e executar a **1ª Compra Real E2E** (Mercado Pago Checkout Pro PIX ➔ Webhook ➔ Fluxo de Caixa `Depto 02` ➔ **Emissão da NF-e no Bling** ➔ Conferência do pedido na **Dimona**).
    3. **Lembrete financeiro (até 25/12):** cancelar assinatura teste do **Magnific Web** (`R$ 80/mês`, vence `27/12/2026`).
    4. **Kit de Etiqueta Interna na Gola:** enviar PDF vetorizado (`8×8 cm`, 1 cor) de **`avasemlimites@gmail.com`** para `atendimento@camisadimona.com.br` + pedir amostra de `Regata` e `Estonada Baby Long`.
    5. **Reta final de produção:** Google 2FA (`avasemlimites@gmail.com`) no Cofre ➔ Virada do Bling (`Homologação ➔ Produção`).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (17–18/12/2026 · Noite)

*   **💾 `AvaMockupStudio` — BOTÃO `SALVAR ARTE FINAL` LIBERADO TAMBÉM NO MODO ARTÍSTICO ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx#L3891-L3952)) ✅:**
    *   Movido o botão principal **`Salvar Arte Final`** para fora do bloco condicional `studioMode === 'technical'`, deixando-o sempre disponível tanto no **Modo Técnico** quanto no **Modo Artístico** (gerando SHA-256 da prancha A3 300 DPI, protocolando automaticamente no `Depto 01 · Jurídico` e gravando na lista **`Artes Finais Salvas`**). Validado com `npx tsc --noEmit` (**0 erros**).
*   **🏙️ NOVA ESTAMPA COLLEGIATE AUTORAL — `VIX CITY · CAMBURI · 2027` (300 DPI TRANSPARENTE + SVG EDITÁVEL + 8 ELEMENTOS SEPARADOS) ✅:**
    *   Criada estampa **100% vetorial/alta precisão** inspirada na referência `Camisa005a.png`, preservando integralmente o [`SELO_AVA_PRETO_ISOLADO_300DPI.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AMOSTRAS/LOGOS/SELO_AVA_PRETO_ISOLADO_300DPI.png) no centro entre `20` e `27` (com as 12 bolinhas alinhadas), `ESPÍRITO SANTO` e `VIX CITY` retos no topo, `CAMBURI` e `VITÓRIA - ES` na base:
        *   **PNG 300 DPI pronto para o Palco:** [`AVA_VixCity_Camburi_2027_Dimona_300DPI.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/ArteEstampas/AVA_VixCity_Camburi_2027_Dimona_300DPI.png) (`2060 × 2108 px` · `300 DPI` · RGBA transparente puro).
        *   **SVG Editável (textos reais + grupos nomeados):** [`AVA_VixCity_Camburi_2027_Editavel.svg`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/ArteEstampas/AVA_VixCity_Camburi_2027_Editavel.svg) (fontes Google Fonts: `Bevan` + `Roboto Slab`).
        *   **8 Elementos Separados (PNG 300 DPI):** pasta `public/imagens/AvaNovaEra/ArteEstampas/VixCity_Camburi_2027_Elementos/` (`01_Espirito_Santo.png` até `08_Vitoria_ES.png`).
*   **🧱 PALCO MULTICAMADAS MODULAR IMPLANTADO (DESACOPLAMENTO GERAL · N IMAGENS + N TEXTOS EDITÁVEIS RETO/ARQUEADO · 100% CLIENT-SIDE ESCALÁVEL) ✅:**
    *   Construído e integrado ao `AvaMockupStudio` com arquitetura 100% desacoplada (reaproveitável na Holding Multi-Lojas, zero biblioteca externa pesada, 100% retrocompatível com todas as Artes Finais já salvas):
        1. [`src/lib/studio/layerTypes.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/layerTypes.ts) — Contrato puro `StudioLayer` (`kind: 'image' | 'text'`), `StudioLayersBySide` e fábricas (`createImageLayer`, `createTextLayer`, `duplicateStudioLayer`).
        2. [`src/lib/studio/layerGeometry.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/layerGeometry.ts) — Motor puro de geometria (cálculo de retângulo sem zona morta, hit-test de cantos, âncora oposta, redimensionamento proporcional e união multi-camada).
        3. [`src/lib/studio/layerRenderer.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/studio/layerRenderer.ts) — Motor puro Canvas 2D com carregamento dinâmico de Google Fonts (`Bevan` e `Roboto Slab` adicionadas em [`avaFonts.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/avaFonts.ts)), rasterização de **Texto Editável em alta resolução (reto ou arqueado `-100%..+100%`)** com auto-trim, e tint/auto-contraste de imagens com cache LRU 60 FPS.
        4. [`src/app/admin/marketing/studio/LayerPanel.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/studio/LayerPanel.tsx) — Painel de Camadas estilo Photoshop (`+ Imagem` com seleção múltipla de arquivos, `+ Texto`, **`Unificar Camadas`** — *Flatten* 300 DPI transparente promovendo o conjunto inteiro para 1 única Arte na posição exata do Palco — ordem `↑ ↓`, visibilidade, bloqueio `Fix/Liv`, duplicar `+1`, excluir `×`, `Centralizar X`, e inspetor contextual de Texto com fonte, peso, `AA`, espaçamento e curvatura/arco).
        5. Integração completa em [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) e [`/api/admin/product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts): hit-test por Z-index, drag/resize/setas/`Delete`, **Termômetro de Cores + Termômetro Analógico de Opacidade (`5%–100%` contínuo, refletido no Palco Técnico/Artístico, na Prancha A3 300 DPI e salvo no PostgreSQL)** e Modo de Mesclagem por camada **ou em todas simultaneamente** quando nenhuma está selecionada, remoção do bloco redundante `2ª Camada · Importar Arquivo` (retrocompatível), Displacement Map + Luz & Sombra no Artístico, exportação A3 300 DPI + SHA-256 Jurídico + Grade de Produtos, e persistência/restauração de `extraLayers` + `artOpacity` no PostgreSQL. Validado com `npx tsc --noEmit` (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS (18/12/2026):**
    1. **📦 Revisão & Padronização dos Formatos de Saída (Exports) do `AvaMockupStudio`:**
       * `1.` **`9:16`** — Mockups Técnico e Artístico (Vitrine `/` + Dimona);
       * `2.` **`1:1`** — Galeria vertical da Página de Compra (`/produtos/[slug]`);
       * `3.` **`Grade de Produtos`** — Lista de Variantes (SKUs/cores/tamanhos) + **Dimensionamento Real Automático da Coleção** + botão **`+ Nova Arte`**;
       * `4.` **`SHA-256` — Blockchain** (`Depto 01 · Jurídico`);
       * `5.` **`Arte Isolada em PNG Fundo Transparente`** — Gabarito Oficial Dimona (`A3 · 3508×4961 px · 300 DPI`, Frente e/ou Costas);
       * *Itens extras levantados para avaliar:* **(6) Par completo Frente + Costas** na mesma exportação/Grade; **(7) Pack Social (`4:5` Feed + `9:16` Stories)** para o `Depto 06/08`; **(8) Nomenclatura padronizada Holding (`LOJA_COD_COR_LADO_FORMATO.png`)**.
    2. **Deploy local ➔ VPS Contabo** *(ato soberano do Genera)* para testar o **Termômetro Analógico de Opacidade (`5%–100%`)** + **`Unificar Camadas`** + **`Salvar Arte Final`** no Modo Artístico.
    3. **Evolução Fase 2 do Multicamadas (Holding):** multi-seleção/agrupamento de N camadas extras com `Shift+Clique` + tabela relacional dedicada `StudioProject` (`storeId` + `userId`) no PostgreSQL para concorrência multi-usuário.
    4. **Retorno da Dimona:** conferir tabela B2B Dropsimples, planilha `.xlsx`, etiqueta lateral INMETRO e orçamento do kit de etiqueta interna (`8×8 cm`).
    5. **Lembrete financeiro (até 25/12):** cancelar assinatura teste do **Magnific Web** (`R$ 80/mês`, vence `27/12/2026`) — site já 100% independente.
    6. **Reta final de produção:** Google 2FA (`avasemlimites@gmail.com`) no Cofre do Jurídico ➔ 1ª Compra Real E2E ➔ Virada do Bling (`Homologação ➔ Produção`).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (16–17/12/2026 · Noite/Madrugada)

*   **🔄 `DEPTO 07` — SEPARAÇÃO SOBERANA `1 · IMAGEM (CRIAR | RECRIAR)` + SALVAR & RECUPERAR PROMPT DE ESCRITA + CONVERSOR `v1 ➔ v2` ([`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx) & [`/api/admin/product-grid/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts)) ✅:**
    *   **Fronteira conceitual blindada:** `Prompt de Escrita` (receita criativa editável da imagem-base, no Passo 2 · `Prompt to Image`) 100% separado de `Arte Final + Dossiê Blockchain` (composição completa aprovada no Passo 4 · `Palco` ➔ Depto 01 · Jurídico).
    *   **Card `1 · Imagem` com dois botões distintos (`Criar` | `Recriar (X)`):** `Criar` inicia do zero (`Referência ➔ Prompt de Leitura ➔ Prompt de Escrita` gravando no PostgreSQL); `Recriar` pula Referência e oculta `Prompt de Leitura`, abrindo direto **`Prompt de Escrita — Recriar a partir do Banco`** com seletor **`Recuperar Prompt de Escrita (X)`**, **`Excluir`**, **`Salvar Prompt`** e trava de segurança impedindo abrir o modelo padrão de *Op Art* antes de escolher um prompt salvo.
    *   **Auto-save + Conversor automático `v1 ➔ v2`:** toda imagem gerada (ou reajustada no Chat) grava automaticamente o Prompt de Escrita em `ava_writing_prompts_v1` (`GET` agora devolve `savedPrompts` + nova ação `DELETE_WRITING_PROMPT`), e os 4 prompts legados de 04/12–07/12 (`Aguia`, `Concha`, `Estrela do Mar`, `Obra 01`) agora abrem automaticamente convertidos da antiga Matriz de 26 Chaves (v1) para os 8 blocos amigáveis do JSON Visual v2 (zero fallback de Op-Art).
*   **⚡ MIGRAÇÃO COMPLETA `FREEPIK / MAGNIFIC ➔ 100% GEMINI IA + BUSCA PÚBLICA GRATUITA + MOTOR LOCAL R$ 0` ([`src/app/api/atelier/magnific/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts), [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx) & [`marketing-studio.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/marketing-studio.module.css)) ✅:**
    *   **Zero dependência e zero custo recorrente Freepik/Magnific** *(Genera cancela a assinatura teste do Magnific Web até 25/12, antes do vencimento em 27/12)*: removidas 100% das chamadas a `api.freepik.com` / `api.magnific.com`.
    *   **Geração & Edição Conversacional 100% Gemini (`GEMINI_API_KEY`):** `GENERATE_MYSTIC_IMAGE` migrado para `gemini-3.1-flash-image` ➔ `gemini-2.5-flash-image` ➔ `gemini-3-pro-image` (síncrono, sem polling lento, com edição direta da imagem no Chat de Reajuste).
    *   **Remover Fundo (IA) & Upscale 300 DPI (R$ 0):** `REMOVE_BACKGROUND` via Gemini chroma-key `#FF00FF` + recorte BFS/despill/Gaussian Alpha no Canvas (com fallback local R$ 0); `Upscale 300 DPI` 100% local no Canvas (padrão Dimona A3 até `3508px` + *Unsharp Mask* 3×3 preservando transparência e pose).
    *   **Busca de Referências Pública Gratuita + Lightbox Editorial Ampliado:** migrada para **Openverse API** (`3 × 20 = 60` imagens reais em paralelo + relaxamento automático de termos restritivos) + **Wikimedia Commons** (zero API key, R$ 0), com **Lightbox ampliado no clique** (`‹ Anterior` / `Próxima ›`, setas `←`/`→`, `ESC`, **`Selecionar esta`** e **`Usar & Avançar p/ Prompt to Image ➔`**) validado ao vivo em produção pelo Genera!
*   **🦅✈️ NOVA ARTE EDITORIAL ICÔNICA — `AVA GAIVOTA-JATO` (PADRÃO DIMONA 300 DPI TRANSPARENTE) ✅:**
    *   Criada e homologada visualmente no Palco Artístico do Cockpit (com `sem LIMITES AVA` no peito direito + Gaivota vista de baixo para cima subindo na diagonal oblíqua com rastro de jato 3,5× longo saindo milimetricamente do centro do leque da cauda): [`AVA_Gaivota_Rastro_Longo_Dimona_A3_300DPI.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Gaivota_Rastro_Longo_Dimona_A3_300DPI.png) (`2026×4521 px` · `300 DPI` · RGBA transparente · Off-White Marfim `#F2EFE6`, recorte justo sem margem morta).
    *   Validado com `npx tsc --noEmit` (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS (17/12/2026):**
    1. **Salvar Arte Final & Gerar Grade da `AVA Gaivota-Jato`** nas cores da Estonada (Verde Musgo, Azul Marinho, Cinza Chumbo) + validar o **Dimensionamento Real Automático da Coleção** no Bloco `Grade de Produtos` + botão `+ Nova Arte`.
    2. **Testar geração & Chat de Reajuste 100% Gemini IA** no `Depto 07` em produção.
    3. **Retorno da Dimona:** conferir tabela B2B Dropsimples, planilha `.xlsx`, etiqueta lateral INMETRO e orçamento do KIT de etiqueta interna (`8×8 cm`).
    4. **Lembrete financeiro (até 25/12):** cancelar assinatura teste do **Magnific Web** (`R$ 80/mês`, vence `27/12/2026`) — site já 100% independente.
    5. **Reta final de produção:** Google 2FA (`avasemlimites@gmail.com`) no Cofre do Jurídico ➔ 1ª Compra Real E2E ➔ Virada do Bling (`Homologação ➔ Produção`).

---

## 1.0-AAAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (15/12/2026 · Tarde/Noite)

*   **🧹 ESTÉTICA DA SUBTRAÇÃO NO `DEPTO 07 · MARKETING DE PRODUTO` — DE 3 CARDS PARA 2 CARDS + FLUXO ÚNICO EM 3 CATEGORIAS ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/page.tsx), [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx), [`TypographicAgentCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/TypographicAgentCard.tsx)) ✅:**
    *   **Card 1 (`COLEÇÃO - Concepção`):** removida a planilha manual de Dimensionamento (35 modelos) do início; restam apenas Nome, Estação, Ano, Tema e Conceito (o Dimensionamento passa a nascer automaticamente da Grade no final).
    *   **Card 2 (`PRODUTO - Criação, Palco & Grade`):** `Agente Tipográfico` integrado com modo `embedded` dentro do fluxo único; padronização global do vocabulário para **`Arte`** (eliminando `Obra`), **`Palco`** e **`Limpar Palco`**.
    *   **Passo 1 (`1 · Origem da Arte`) com 3 Categorias adaptativas:**
        1. **`1 · Criar Imagem`** (`Origem` ➔ `Prompt to Image` ➔ `Tratamento` ➔ `Palco` ➔ `Grade`).
        2. **`2 · Criar Frase`** (`Origem` ➔ `Agente Tipográfico` ➔ `Palco` ➔ `Grade`).
        3. **`3 · Importar Arquivo`** (`Origem` ➔ `Tratamento` ➔ `Palco` ➔ `Grade` — nada de `Prompt to Image` aparece).
    *   **Tela `Tratamento` enxuta:** removidos `Prancha A3 Ao Vivo`, `Baixar PNG A3`, dropdowns/campos duplicados, `SHA-256` e `Enviar ao Jurídico`; adicionado botão **`Suavizar Bordas`** (filtro Gaussiano 3×3 no Alpha).
    *   **Faixa Fixa Superior limpa:** `Arte Ativa`, Coleção herdada, dropdown único **`Recuperar Arte Salva (X/10)`** + **`Excluir`** direto na barra e selo **`Arte Final ✓`** (zero jargão jurídico no Studio Criativo).
*   **🎨 `AvaMockupStudio` — MOCKUP TÉCNICO HARMONIZADO + `9:16 | 1:1` + REGISTRO JURÍDICO AUTOMÁTICO + LISTA DAS 10 ÚLTIMAS ARTES FINAIS ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`marketing-studio.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/marketing-studio.module.css)) ✅:**
    *   **Mockup Técnico limpo:** `Fornecedor: Dimona`, `Modelo: Estonada`, `Lado da Estampa: Frente | Costas`, **`2ª Camada: Importar Arquivo`** (botão único para Logo/Frase PNG), removido card redundante `Tamanho` e checkbox `Remover fundo claro`.
    *   **Harmonia Visual:** botões de Cores e Tamanhos equalizados à mesma altura de `Frente | Costas` (`34px`, `gap: 10px`), coluna direita com `align-items: stretch` e barra de ações ancorada à base do Palco.
    *   **Chaveador de Enquadramento `9:16 · Vitrine` | `1:1 · Compra`:** `1:1` corta o espaço vazio inferior no Palco e exporta `1800×1800 px` para a Página de Compra; `9:16` exporta `1800×3200 px` e mantém `Aplicar & Gerar Grade` blindado em `9:16`.
    *   **Ato Decisório `Salvar Arte Final` + Jurídico Automático:** ao aprovar e clicar em `Salvar Arte Final`, o sistema salva na nova lista própria **`Artes Finais Salvas (10 últimas)`** abaixo do Palco (com `Carregar no Palco`, `Baixar PNG` e `Excluir`) e **automaticamente nos bastidores** gera o `SHA-256` da composição final e protocola no `Depto 01 · Jurídico` + `Central de Arquivos > Artes`.
*   **🏄‍♂️ MODELO EDITORIAL AUTORAL AVA VITÓRIA (10 FOTOS OFICIAIS · 5 CORES ESTONADA FRENTE + COSTAS) PLUGADO NO MOCKUP ARTÍSTICO ✅:**
    *   Gerado kit completo **100% autoral** (surfista brasileiro com dreads queimados de sol, óculos escuros estilo Balenciaga, tatuagens fine-line, zero risco jurídico) salvo em `public/imagens/mockups/ava_model_estonada_{chumbo,marinho,verde_musgo,marrom,uva}_{front,back}.jpg`.
    *   Plugado no **Modo Artístico** com cálculo geométrico exato (`5,28 px/cm`, cabeça no topo, barra em `582px` cabendo 100% no `1:1`, tracejado A3 Dimona `154×223 px` a 4 dedos da gola), Displacement Map + Luz & Sombra calibrados no torso, **2ª Camada (`Importar Arquivo`) liberada também no Artístico**, e amostragem automática do pixel `(2,2)` para borda lateral 100% invisível. Validado ao vivo pelo Genera (teste da Águia em `Luz Indireta`) e `npx tsc --noEmit` (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS (16/12/2026):**
    1. **Testar 2ª Camada (Logo) + Costas no Mockup Artístico** com o modelo editorial AVA nas 5 cores da Estonada.
    2. **Bloco 3 (`Grade de Produtos`):** adicionar o **Dimensionamento Real Automático da Coleção** (resumo de artes, modelos, cores, SKUs e custo PoD calculado a partir da Grade) + botão **`+ Nova Arte`**.
    3. **Retorno da Dimona:** conferir tabela B2B Dropsimples, planilha `.xlsx`, etiqueta lateral INMETRO e orçamento do KIT de etiqueta interna (`8×8 cm`).
    4. **Google 2FA (`avasemlimites@gmail.com`)** no Cofre do Jurídico + **Deploy na VPS Contabo** *(ato soberano do Genera)* + **1ª Compra Real E2E** + **Virada do Bling (`Homologação ➔ Produção`)**.

---

## 1.0-AAAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (14/12/2026 · Tarde/Noite)

*   **🎞️ VITRINE (`/`) — HERO SLIDESHOW EDITORIAL COM 3 ARTES ([`HeroSlideshow.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/HeroSlideshow.tsx), [`HeroSlideshow.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/HeroSlideshow.module.css) & [`src/app/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.tsx)) ✅:**
    *   Hero desktop convertido em Slideshow crossfade (`0.9s`, troca a cada `6s`, pausa no hover, setas sutis no hover e 3 indicadores minimalistas na base) com `hero-orange-vitoria-bw.png`, `Chuva_Help.PNG` e `Skate_Help.PNG`, preservando a retícula halftone e o card Mobile.
*   **🛍️ PÁGINA DE COMPRA (`/produtos/[slug]`) — LAYOUT EDITORIAL HIGH COMPANY + FRETE SELECIONÁVEL E OBRIGATÓRIO ([`page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/%5Bslug%5D/page.tsx), [`ProductDetailsClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/%5Bslug%5D/ProductDetailsClient.tsx), [`product-details.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/%5Bslug%5D/product-details.module.css), [`globals.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/globals.css) & [`CartDrawer.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/CartDrawer.tsx)) ✅:**
    *   **Coluna 1 (Esquerda · `1.32fr`):** Galeria vertical rolável com cards `1:1` (`object-fit: cover; object-position: center`) eliminando o vão branco entre camisetas (Vitrine `/` segue 100% `9:16`).
    *   **Coluna 2 (Direita · `0.95fr`):** Coluna de compra **FIXA (`position: sticky; top: 135px`)** sem barra de rolagem interna (`overflow-x: clip` em `html, body`), com **3 Acordeões Retráteis fechados por padrão** (`Detalhes e Composição ⌄`, `Medidas ⌄`, `Instruções de Lavagem ⌄`).
    *   **Frete Selecionável + Bloqueio antes do `COMPRAR`:** Radio clicável por transportadora (PAC/SEDEX) + total ao vivo (`Camiseta × Qtd + Frete`), envio automático do CEP/frete escolhido para o `CartDrawer`, e aviso **`Por favor, defina o Frete antes da compra!`** com foco no campo CEP caso clique em `COMPRAR` sem calcular o frete.
*   **📦 RASTREAMENTO COMPLETO SEM LOGIN (`/rastreio` + WEBHOOK DIMONA + API LGPD) ✅:**
    *   [`/api/webhooks/dimona`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/webhooks/dimona/route.ts) atualizado para gravar `trackingCode`, `trackingUrl` e avanço de etapa nos pedidos reais (`ava_corporate_workflow_v1` e `ava_order_meta_v1`).
    *   Criada API pública segura [`/api/orders/track`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/orders/track/route.ts) (valida **CPF + Número do Pedido** sem expor endereço/telefone) e página editorial [`/rastreio`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/rastreio/page.tsx) (linkada no rodapé da Home) com linha do tempo de 4 etapas, cópia de código e link direto Correios/transportadora.
*   **🎨 `AvaMockupStudio` & CATÁLOGO OFICIAL DIMONA — 5 EVOLUÇÕES CIRÚRGICAS ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`dimonaSkuCatalog.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaSkuCatalog.ts)) ✅:**
    *   **Novos Moldes Mestres Definitivos:** instalados `AVA_Mockup_Mestre_Branca_Frente_9x16.png` e `AVA_Mockup_Mestre_Branca_Costas_9x16.png` em 2× Retina com tingimento em tempo real.
    *   **Apagar Arte no Mockup:** `Delete`/`Backspace` agora apaga Arte Principal, Logo ou grupo; botão `Remover Arte (Frente/Costas)` na barra de lado; `Limpar Mockup` zera imagem carregada e caches.
    *   **Exportação Direta da Fábrica:** botão **`Baixar Arte Fábrica (Frente/Costas · PNG 300 DPI)`** direto no Studio (PNG transparente A3 sem camiseta) + suporte a `showSaveFilePicker` ("Salvar como...") chamado imediatamente no clique.
    *   **Termômetro de Cor Calibrado:** stops do gradiente alinhados ao HSL real (`0°–360°`) + detecção automática de arte plana/tipografia e calibração perceptual de azul e amarelo nas Camadas 1 e 2.
    *   **Sincronização 100% Oficial dos SKUs Dimona (`dimonaSkuCatalog.ts`):** corrigidas as cores de `Estonada Prime` (5 cores oficiais reais: `Cinza Chumbo`, `Azul Marinho`, `Verde Musgo`, `Marrom`, `Vinho Uva`), `Dimona Prime` (inclui `Branco`, `Preto`, `Marfim`/Off-White) e `Dimona Oversized` (`Branco`, `Preto`, `Off-White` com hífen normalizado) — eliminando SKUs sintéticos inválidos no Grid.
*   **🎯 PRÓXIMAS TAREFAS (15/12/2026):**
    1. **Simplificação & Estética da Subtração no `Depto 07` (`Studio`):** revisar com Genera + Tripoint itens repetidos, confusos e nomenclaturas anti-intuitivas levantados na tarde de 14/12.
    2. **Retorno da Dimona (chamado enviado em 14/12):** confirmar tabela B2B Dropsimples vigente, planilha `.xlsx` atualizada (checar se Polo/Regata estão na API), tamanho na etiqueta lateral INMETRO e orçamento do KIT de etiqueta interna na gola (`8×8 cm` transfer térmico).
    3. **Google 2FA do `avasemlimites@gmail.com`:** salvar códigos backup no Cofre do `Depto 01 · Jurídico`.
    4. **Deploy na VPS Contabo (`./scripts/deploy.sh` — ato soberano do Genera)** + **1ª Compra Real E2E** + **Virada do Bling (`Homologação ➔ Produção`)**.

---

## 1.0-AAAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (13/12/2026 · Tarde)

*   **✍️ `DEPTO 07` — NOVO CARD RETRÁTIL `AGENTE TIPOGRÁFICO` (FRASES, FILOSOFIA AVA & FONTES) + PONTE 300 DPI PARA O PALCO DO MOCKUP ✅:**
    *   **Separação de Responsabilidades + Composição Pura:** Criado o Card 2 retrátil ([`TypographicAgentCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/TypographicAgentCard.tsx)) entre `Concepção` (Card 1) e `Bancada Imagética & Studio` (Card 3 — `Prompt to Image` / JSON Visual v2 100% intocado) em [`src/app/admin/marketing/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/page.tsx).
    *   **Base de Conhecimento Viva no PostgreSQL ([`src/lib/typographicKnowledge.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/typographicKnowledge.ts) & [`/api/admin/typographic-agent/knowledge`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/typographic-agent/knowledge/route.ts)):** Pré-semeada e editável (`História 20+ anos`, `Filosofia & Pilares`, `Antifilosofia — o que a AVA nunca diria`, `Notas da Coleção` e `Caderno de Frases Aprovadas`), com botão 1-clique para **indexação única via Gemini Vision das 32 fotos do Mural `/sobre-nos`** (`public/imagens/mural/mural_1..32.png`).
    *   **Mesa Criativa do Agente Tipográfico ([`/api/admin/typographic-agent/chat`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/typographic-agent/chat/route.ts)):** Gemini sob demanda (zero consumo em standby), parâmetros `Idioma (PT/EN/Mix)`, `Aplicação (Frente+Costas / Só Frente / Só Costas)` e `Tom`, 4 atalhos rápidos e retorno de propostas estruturadas clicáveis (`Usar Frente + Costas`, `Só Frente`, `Só Costas`, `Salvar no Caderno`).
    *   **Compositor Tipográfico 300 DPI + Fontes ([`src/lib/avaFonts.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/avaFonts.ts) & [`/api/admin/typographic-agent/render-save`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/typographic-agent/render-save/route.ts)):** Compartilha o catálogo de 60+ fontes + `Exotc350` + upload de fontes customizadas via `/api/fonts`, preview ao vivo sobre fundo xadrez transparente, alinhamento, peso, `CAIXA ALTA`, entrelinha, tracking, render PNG transparente `300 DPI` com auto-trim salvo em `data/media-uploads/` (servido via `/api/media/`) + `SHA-256` real.
    *   **Palco Convergente no [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx):** Suporte a `backArtworkImageUrl` (frases independentes Frente e Costas na mesma camisa) e `incomingOverlay` (composição híbrida **Frase + Imagem** sobreposta na 2ª camada manipulável do Studio). Validado com `npx tsc --noEmit` (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS:**
    1. **Testar o `Agente Tipográfico` no `Depto 07`:** rodar a indexação única das 32 fotos do Mural `/sobre-nos`, criar e aprovar as primeiras frases com o Tripoint e validar o envio para o `AvaMockupStudio` (Frente + Costas e modo híbrido).
    2. **E-mail oficial para `atendimento@camisadimona.com.br`:** confirmar tabela Dropsimples, padrão sem etiqueta na nuca e orçamento do kit de etiqueta interna (`PDF vetorizado 8×8 cm` do Tripoint).
    3. **Deploy na VPS Contabo (`./scripts/deploy.sh` — ato soberano do Genera)** + **1ª Compra Real E2E pelo site (`https://avasemlimites.com.br`)** + **Virada Oficial do Bling (`Homologação ➔ Produção`)**.

---

## 1.0-AAAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (12/12/2026 · Noite)

*   **🏭 CONTA OFICIAL PJ DA AVA NA DIMONA (DROPSIMPLES) CRIADA + API v2 + WEBHOOK + CARTÃO VIRTUAL CADASTRADO ✅:**
    *   Criada a conta oficial PJ da **AVA Sem Limites** na Dimona (`avasemlimites@gmail.com` · CNPJ `55.197.681/0001-11` · IE `084432438`), separando definitivamente a operação da empresa da conta pessoal do Genera (garantindo acesso à tabela B2B Dropsimples: ~R$ 55 frente / R$ 73 frente + costas).
    *   Gerada a nova **`DIMONA_API_KEY` PJ oficial**, atualizada e deduplicada na linha 18 do [`.env`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/.env#L18) (pronta para sincronização automática via [`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh#L77-L79)).
    *   Configurado o **Webhook oficial** da Dimona apontando para `https://avasemlimites.com.br/api/webhooks/dimona` ([`src/app/api/webhooks/dimona/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/webhooks/dimona/route.ts)).
    *   Cadastrado o **cartão virtual PJ (`**** 7666` · val. `12/33`)** na Dimona, mantendo **`Pagamento Automático` DESATIVADO** propositalmente como trava de segurança para conferência visual (preço de lojista, SKU e posicionamento) no 1º pedido real.
    *   **"Trio Ternura" 100% conectado (APIzado):** **Bling ERP v3 (`e-CNPJ A1` + NF-e SEFAZ-ES)** + **Mercado Pago Checkout Pro Produção** + **Dimona Dropsimples API v2 (PJ AVA)**.
*   **💳 AUDITORIA DO FLUXO DE CHECKOUT NO SITE — 100% IMPLANTADO ✅:**
    *   Auditados [`CartDrawer.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/CartDrawer.tsx), [`/api/checkout`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/checkout/route.ts), [`mercadopagoClient.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/mercadopagoClient.ts), [`/api/webhooks/mercadopago`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/webhooks/mercadopago/route.ts) e [`/pedido/retorno`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/pedido/retorno/page.tsx): ciclo completo de sacola, ViaCEP, frete real, Checkout Pro (PIX/Cartão), webhook anti-fraude e injeção automática na Esteira (`1_AGUARDANDO_NFE`) confirmado 100% pronto.
*   **🎨 TRATAMENTO OFICIAL DIMONA A3 300 DPI + MOCKUPS TÉCNICOS LISOS — `AVA GOOD GOES ON` (ESTONADA VERDE MUSGO · GG · SKU `10122114911`) ✅:**
    *   Convertidas as artes de `public/imagens/AvaNovaEra/` do formato antigo (`4200×4800`, frente centralizada em preto) para o padrão oficial **Dimona A3 (`3508×4961 px` · `300 DPI` · RGBA transparente)** com tinta **Off-White Marfim (`#ECE6D6`)** fiel às referências:
        *   [`AVA_Good_Goes_On_Dimona_Frente_A3_300DPI.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Good_Goes_On_Dimona_Frente_A3_300DPI.png) — reposicionada fora do centro para o peito direito de quem veste (`8,5 × 4,2 cm`), alinhada pixel a pixel com o mockup.
        *   [`AVA_Good_Goes_On_Dimona_Costas_A3_300DPI.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Good_Goes_On_Dimona_Costas_A3_300DPI.png) — `27,8 × 29,4 cm` no alto das costas com margem lateral segura no A3.
        *   [`AVA_Good_Goes_On_Mockup_Tecnico_VerdeMusgo_Frente.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Good_Goes_On_Mockup_Tecnico_VerdeMusgo_Frente.png) e [`AVA_Good_Goes_On_Mockup_Tecnico_VerdeMusgo_Costas.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/AvaNovaEra/AVA_Good_Goes_On_Mockup_Tecnico_VerdeMusgo_Costas.png) — moldes técnicos lisos (sem dobras) tingidos em **Verde Musgo Estonado (`#3F4A3C`)**.
    *   Originais movidos pelo Genera para `public/imagens/AvaNovaEra/ORIGINAL/`. SKU oficial confirmado em [`dimonaOfficialSkus.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaOfficialSkus.ts): `Estonada Prime T-Shirt · Verde Musgo · GG` = **`10122114911`**.
*   **🏷️ ALINHAMENTO OFICIAL DE ETIQUETA INTERNA NA DIMONA (DROPSIMPLES):**
    *   Verificadas regras oficiais: kit de transfer térmico interno na gola (`PDF vetorizado` · `máx. 8×8 cm` · `1 cor`) com setup único a partir de **~R$ 900,00 (até 2× no cartão ou boleto)** + **`R$ 2,00/peça`** na aplicação (prazo até 45 dias); opção gratuita *sem etiqueta na nuca* via e-mail para `atendimento@camisadimona.com.br` (pendente confirmar se o tamanho `P–XGG` permanece na etiqueta lateral obrigatória INMETRO).
    *   Genera alinhando com **Tripoint** e sócios a contratação imediata do kit de etiqueta oficial da AVA em 2× usando saldo da conta da AVA.
*   **🎯 PRÓXIMAS TAREFAS (SEGUNDA-FEIRA — FECHAMENTO DA COLEÇÃO COM TRIPOINT & ABERTURA DA LOJA):**
    1. **E-mail oficial para `atendimento@camisadimona.com.br` (de `avasemlimites@gmail.com`):** confirmar tabela Dropsimples + padrão sem etiqueta na nuca (checando indicação do tamanho) + enviar o **PDF vetorizado (`8×8 cm` · 1 cor)** do Tripoint para orçamento do kit de etiqueta interna AVA.
    2. **Fechar a coleção com o Tripoint** (artes A3 300 DPI + cadastro na Vitrine `/admin/grid-manager`) e rodar **`./scripts/deploy.sh`** (ato soberano do Genera) para subir a nova `DIMONA_API_KEY` PJ e os arquivos novos para a VPS.
    3. **1ª Compra Real E2E pelo site (`https://avasemlimites.com.br`):** Vitrine (`AVA Good Goes On` · Estonada Verde Musgo · GG) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ `Depto 02` (Fluxo de Caixa + NF-e Bling) ➔ `Depto 04` Dimona (conferir valor de lojista no painel antes de liberar o pagamento).
    4. **Virada Oficial de Produção no Bling (`2 - Homologação` ➔ `1 - Produção`)** + abertura oficial da loja pública.
    5. **🎨 Criar o `Agente Estilista AVA` (`Depto 07 · Marketing de Produto`):** Base de Conhecimento Viva no PostgreSQL (20+ anos da AVA + indexação das 32 fotos do Mural `/sobre-nos`) com os 2 modos criativos (`Coleção Só de Frases` e `Coleção de Imagens Autorais` em `JSON Visual v2`).

---

## 1.0-AAAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (11/12/2026 · Tarde/Noite)

*   **🔐 `e-CNPJ A1` EMITIDO, INSTALADO NO BLING (`A1 - Servidor` · VÁLIDO ATÉ `09/12/2027`) & BLINDADO NO COFRE ✅:**
    *   Recuperado o código de emissão `QVD792` (Protocolo `VHX-ZKKM-FH9`), emitido e baixado o arquivo `.pfx` na **AC SyngularID** (`docs/DOCS_EMPRESA/55.197.681 GUSTAVO HAUEISEN ZIMERER PERPETUO_55197681000111.pfx`, protegido fora do Git pelo `.gitignore`).
    *   Certificado instalado e salvo no **Bling ERP** (`A1 - Servidor`, válido até **`09/12/2027`**) e arquivado com senha e termo no **Cofre do `Depto 01 · Jurídico`** (`Assinaturas & Certificados`), devidamente trancado.
*   **🧾 1ª NF-e DE HOMOLOGAÇÃO (`#000001` · SÉRIE 1) AUTORIZADA DE PRIMEIRA NA SEFAZ-ES + DANFE COM LOGO AVA ✅:**
    *   Emitida e autorizada com **zero rejeição** pela SEFAZ-ES (**Protocolo `332260000272421`**, `11/12/2026 19:09:30`), validando `CNPJ 55.197.681/0001-11`, `IE 084432438`, `CRT 4 (MEI)`, `CSOSN 0102`, `CFOP 5.102`, `NCM 6109.10.00`, campos da Reforma Tributária (`IBS/CBS`) e DANFE oficial estampado com a logo `sem LIMITES ava`.
    *   Validada ao vivo no nosso painel `Depto 02 · Financeiro` (`Bling Conectado · 1 NF-e(s)` · `Autorizada`).
*   **🛠️ ENRIQUECIMENTO DE NF-es NO PAINEL ([`src/lib/blingClient.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/blingClient.ts#L313-L370)) ✅:**
    *   Atualizado `listBlingNfes` para consultar `GET /nfe/{id}` (em lotes de 2) para as notas recentes que vierem sem `valorNota`/`linkDanfe` na listagem resumida do Bling v3 — exibindo **Valor real** e botões clicáveis **`DANFE ↗`** / **`XML ↗`** direto no `Depto 02`.
*   **🎨 `AvaMockupStudio` — CHAVEADOR `[ Técnico ] | [ Artístico ]` + DISPLACEMENT 3× RETINA + ETIQUETA INTERNA + ESPELHO AO VIVO A3 300 DPI ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx)) ✅:**
    *   Substituído o título do passo 7 pelos 2 botões chaveadores **`Técnico | Artístico`** controlando o mesmo Canvas, com botão **`Agrupar (Shift)`** também no modo `Artístico`.
    *   Gerados e instalados os 2 moldes fotográficos realistas da **Estonada Prime Vintage** (`public/imagens/mockups/tshirt_artistic_front.jpg` e `tshirt_artistic_back.jpg`) em **2× Retina (`1200×1480`)**, auto-alinhados ao molde técnico, com recorte BFS + erosão 1px + **Gaussian Smooth Alpha 2 passadas** (bordas sedosas sem serrilhado).
    *   Motor nativo HTML5 Canvas em **3× Retina (`CANVAS_DPR`)** (zero dependências): **Displacement Map** + **Modo de Mesclagem independente por camada** (`Normal | Multiplicação | Sobreposição | Luz Indireta | Luz Direta | Divisão`) + **Luz & Sombra do Tecido** + **Absorção/Opacidade** + **Fundo selecionável** (`Off-White AVA | Branco Puro | Transparente`) + **Etiqueta Interna Silkada na Gola (`☑`)** + **Download PNG `1800×2220`**.
    *   **Passo 6 — Espelho Ao Vivo da Prancha A3 Dimona:** chaveador **`[ Prancha A3 Dimona (Ao Vivo) ] [ Arte Original ]`** refletindo em tempo real tamanho, posição, cor e Logo AVA do Passo 7 sobre fundo xadrez transparente A3 (`29×42cm`) + botão **`Baixar PNG A3 300 DPI (Dimona)`** (`3508×4961 px`).
    *   **Passo 3 & Passo 6 — Paginação Inferior Freepik + `Remover Fundo (IA)` + `Chat de Reajuste Criativo` ([`/api/atelier/magnific`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts#L1220-L1435) & [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx)):**
        *   Barra de paginação (`‹ Anterior | Próxima › | Fechar ×`) adicionada abaixo da última imagem da grade Freepik.
        *   Botão 1-clique **`Remover Fundo (IA)`** (`POST /v1/ai/beta/remove-background` síncrono + salvamento PNG transparente + novo SHA-256).
        *   **Chat de Reajuste Criativo** no Passo 6: conversa em português com Gemini Vision sobre a arte atual ➔ atualiza o **Prompt de Escrita (JSON Visual v2)** ➔ regera nova imagem + **novo SHA-256**, mantendo a versão anterior preservada em **`Recuperar Arte Salva`** (e encaminhando pedidos puros de remoção de fundo direto para `REMOVE_BACKGROUND`).
        *   Etiqueta interna silkada na gola reposicionada (`y=80`, `logoW=28`) para encaixe limpo na meia-lua interna da gola.
    *   **🗂️ REORGANIZAÇÃO EM 5 ABAS CATEGORIZADAS + BANCADA SEMPRE LIMPA + `P&B ALTO CONTRASTE` FIEL + `STRUCTURE_REFERENCE` ([`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx), [`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`/api/atelier/magnific`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts)) ✅:**
        *   **Bancada Sempre Limpa ao Abrir:** desativado auto-restore de rascunho antigo do `localStorage` no mount (`ProductBuilderCard` e `AvaMockupStudio`); toda sessão abre limpa na **Aba 1** com os **3 passos completos**.
        *   **Faixa Fixa da Obra Ativa + 5 Abas Limpas:** traz **`Recuperar Arte Salva (X/10)`** + **`+ Nova Obra`** direto na barra superior fixa (para continuar qualquer arte pulando direto para a aba desejada) e as 5 abas **`1 · Briefing & Referência`** · **`2 · Prompt & Criação IA`** · **`3 · Acabamento & Registro`** · **`4 · Studio (Técnico | Artístico)`** · **`5 · Grade de Produtos`**.
        *   Quando já existe obra ativa, o **Passo 3 (`Imagem de Referência`)** oculta automaticamente e dá lugar ao botão **`+ Gerar Nova Imagem`** (revelando o Passo 3 sob demanda).
        *   Novo botão 1-clique **`P&B Alto Contraste`** (e intenção `GRAYSCALE_HIGH_CONTRAST` no Chat): converte os pixels da imagem atual preservando 100% da pose e transparência PNG + novo SHA-256 (zero alucinação).
        *   `GENERATE_MYSTIC_IMAGE` agora recebe `structure_reference` (`structure_strength: 60`) quando disparado pelo Chat de Reajuste Criativo, preservando silhueta e enquadramento; e `artLoadedTick` sincroniza instantaneamente o Espelho Ao Vivo A3 no `onload`. Validado com `npx tsc --noEmit` (**0 erros**).
*   **🎯 PRÓXIMAS TAREFAS (PRÓXIMA SESSÃO — 12/12/2026):**
    1. **🎨 Criar o `Agente Estilista AVA` (em alinhamento no `Depto 07 · Marketing de Produto`):**
       * **Base de Conhecimento Viva (PostgreSQL, editável, sob demanda / zero consumo em Standby — padrão `Dr. Lex`, `Dr. Counter` e `Eva`):** alimentada pelos **20+ anos de história da AVA** (`Sobre Nós`, valores `Atitude · Valorização · Amizade`, Vitória-ES, ruas, música, skate, comunidade, textos/vídeos históricos) + **indexação única via Gemini Vision das 32 fotos reais do Mural (`/sobre-nos`, `public/imagens/mural/mural_1..32.png`)**.
       * **2 Modos Criativos plugados direto no `Depto 07`:**
         * **Coleção Só de Frases (Tipográfica):** frases autorais com o DNA da AVA + direção tipográfica + sugestão de cor de malha Estonada + botão 1-clique **`Enviar p/ Aba 2 (Prompt & Criação IA) ➔`**.
         * **Coleção de Imagens Autorais:** conceitos visuais cruzando a história da AVA com a estética desejada, já devolvendo o **`JSON Visual v2`** pronto para carregar na Aba 2.
       * **Alinhar antes de codar:** (a) Local no `Depto 07` (Card Retrátil próprio vs. Aba 1); (b) Textos/vídeos históricos dos 20+ anos para semear a Base de Conhecimento; (c) Batismo do Agente na Mesa Redonda.
    2. **Validação visual do deploy das 5 Abas + `P&B Alto Contraste` + Etiqueta reposicionada** no `Depto 07` (e revisão dos moldes artísticos com o Tripoint).
    3. **Teste E2E Completo (PIX + Webhook + Fluxo de Caixa + NF-e automática pelo painel AVA):** Vitrine (`CartDrawer` + Frete) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ `Depto 02` ➔ NF-e Bling ➔ `Depto 04` Dimona.
    4. **Virada Oficial de Produção no Bling:** Trocar ambiente NF-e de `2 - Homologação` ➔ `1 - Produção` no momento da abertura pública da loja.

---

## 1.0-AAAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (11/12/2026 · Madrugada)

*   **📐 ROTA OFICIAL `/admin/arquitetura` + REDIRECT AUTOMÁTICO `/admin/engenharia` + FEEDBACK INLINE MERCADO PAGO ✅:**
    *   Criada rota oficial [`/admin/arquitetura`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/arquitetura/page.tsx) + [`ArquiteturaClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/arquitetura/ArquiteturaClient.tsx) (Armando é Arquiteto), exibindo o feedback do botão **`Testar Token Mercado Pago`** também **inline** dentro do sub-card do gateway.
    *   [`/admin/engenharia/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/engenharia/page.tsx) convertido em redirect automático para `/admin/arquitetura` preservando query params (`?bling=connected`, `?bling=error&msg=...`).
    *   Todos os links internos atualizados ([`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx), [`AdminCockpitClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminCockpitClient.tsx), [`financeiro/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/financeiro/page.tsx), [`producao/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/producao/page.tsx) e [`/api/bling/callback`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/bling/callback/route.ts)).
*   **💰 DEPTO 02 · FLUXO DE CAIXA REAL + TERMÔMETRO TETO MEI (`R$ 81.000/ANO`) + `DR. COUNTER` (CONTADOR & CFO IA) ✅:**
    *   **Motor Real ([`src/lib/cashflowEngine.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/cashflowEngine.ts)) + API ([`/api/financeiro/fluxo-caixa`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/financeiro/fluxo-caixa/route.ts)):** Consolida vendas pagas no Mercado Pago (`prisma.order`), taxas de gateway, custo PoD Dimona, custos fixos pagos/previstos da Matriz (`ava_custo_operacional_v4`), lançamentos avulsos (`ava_cashflow_entries_v1`) e **Termômetro Teto MEI (`R$ 81.000/ano` + tolerância `+20% = R$ 97.200`)**.
    *   **Card 5 Retrátil ([`CashflowCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/financeiro/CashflowCard.tsx)):** Seletor de competência (`YYYY-MM`), barra visual do Teto MEI, 4 KPIs reais, formulário `+ Lançamento Avulso` e extrato consolidado.
    *   **`Dr. Counter` ([`/api/dr-counter/chat`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/dr-counter/chat/route.ts) + [`DrCounterCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/financeiro/DrCounterCard.tsx)):** Agente Contador & CFO IA sob demanda (zero consumo em Standby) em Gemini (`gemini-3.5-flash-lite` + fallbacks), com injeção automática do **snapshot ao vivo do Fluxo de Caixa + Termômetro MEI + NF-es do Bling ERP v3**, 4 atalhos de auditoria e anexo `.xml/.csv/.txt`.
*   **🧭 DECISÃO ESTRATÉGICA — BLING MCP DESCARTADO (SIMPLICITY FIRST) ✅:**
    *   Avaliado o Bling MCP (`https://mcp.bling.com.br/mcp`) e descartado por ser redundante diante da nossa integração direta com a **API v3 do Bling** + **`Dr. Counter`** integrado à empresa inteira.
*   **Validação Técnica:** `npx tsc --noEmit` aprovado com **0 erros (`Exit code 0`)**.
*   **🎯 PRÓXIMAS TAREFAS (VIRADA OFICIAL DE PRODUÇÃO):**
    1. **Deploy das conquistas locais na VPS Contabo** (ato soberano do Genera).
    2. **Finalizar emissão do `e-CNPJ A1 (.pfx)` (Protocolo `vhx-zkkm-fh9`):** Gustavo recupera código de 6 dígitos no **app Syn** ➔ baixar `.pfx` + senha ➔ subir no Bling + guardar no Cofre do Jurídico.
    3. **Teste E2E Real de Venda + 1ª NF-e de Homologação (SEFAZ-ES):** Vitrine (`CartDrawer` + Frete) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ Esteira `Depto 02` ➔ 1ª NF-e Homologação no Bling ➔ `Depto 04` Dimona.

---

## 1.0-AAAAAAAAAAAAAAAA. Histórico da Sessão Anterior (10/12/2026 · Tarde/Noite)

*   **💳 MERCADO PAGO CHECKOUT PRO (PRODUÇÃO OFICIAL) — 100% CONECTADO, HOMOLOGADO AO VIVO & GUARDADO NO COFRE (`PERPTUOGUSTAVO`) ✅:**
    *   Geradas com o titular Gustavo as **Credenciais de Produção** no Mercado Pago Developers (`MERCADOPAGO_ACCESS_TOKEN` + `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`).
    *   Ajustados e validados no [`.env`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/.env) local (`MERCADOPAGO_ACCESS_TOKEN`, `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY` e correção da duplicação em `BLING_REDIRECT_URI`) e sincronizados na VPS Contabo via deploy do Genera.
    *   **Validação ao Vivo em `https://avasemlimites.com.br/admin/engenharia` (`Depto 03 · Arquitetura & TI`):** Botão **`Testar Token Mercado Pago`** retornou selo verde oficial **`Mercado Pago respondeu OK · Conta: PERPTUOGUSTAVO`**.
    *   Credenciais de produção salvas e cifradas em **AES-256-GCM** no **Cofre Unificado do `Depto 01 · Jurídico`** (`🔑 Senhas & Acessos ➔ Bancos & Gateways`), além de backup do `.env` em `📁 Arquivos em Subpastas`.
    *   **Tríade de Produção Completa e Ativa na VPS:** **Dimona API v2 (300 DPI)** + **Bling ERP v3 (OAuth 2.0)** + **Mercado Pago Checkout Pro Produção (PIX & Cartão)**.
*   **🧾 BLING ERP — CONFIGURAÇÃO FISCAL 100% PRONTA PARA 1ª NF-e DE HOMOLOGAÇÃO + `e-CNPJ A1` RENOVADO ✅:**
    *   Configurações de NF-e conferidas e salvas no Bling: **Layout `4.00`**, **Ambiente `2 - Homologação (teste)`**, `Lançar estoque` desativado (ideal PoD), frete `0 - CIF` e numeração automática (Série `1` · Número `1`).
    *   **Naturezas de Operação (18 regras do MEI Comércio)** cadastradas no Bling com **`Venda de mercadoria a não contribuinte`** como **`padrão venda`** e **`Devolução de venda`** como **`devolução (entrada)`**.
    *   Auditado [`src/lib/blingClient.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/blingClient.ts) (`createBlingNfe`): já envia `NCM 6109.10.00`, `origem: 0`, `unidade: UN`, CPF e endereço completo.
    *   **Novo Certificado `e-CNPJ A1` (1 ano · até dez/2027):** Renovado pelo Gustavo na **AC SyngularID / AR Sic** (Protocolo **`vhx-zkkm-fh9`**, termo em [`docs/DOCS_EMPRESA/termoTitularidade.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/DOCS_EMPRESA/termoTitularidade.pdf)). Falta apenas o Gustavo recuperar o **código de emissão de 6 dígitos** via biometria facial no **app Syn** no celular dele amanhã ➔ gerar o `.pfx` + senha ➔ subir no Bling (`Configurações ⚙️ ➔ Certificado Digital`) e guardar cópia no Cofre do Jurídico.
*   **🎨 `AvaMockupStudio` — REFINO VISUAL CIRÚRGICO ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx#L2484-L2552)) ✅:**
    *   Barra de espectro de cor afinada de `10px` ➔ **`6px`** (mesma espessura da barra de tamanho) e bloco de **Tamanho** (slider + `Centralizar | Peito / Logo | Full Dimona`) envolto no mesmo card padronizado (`#FAFAFC`, borda `1px`). Validado pelo Genera!
*   **🛡️ BLINDAGEM ADMINISTRATIVA — RESERVA INK (CONTAS ARMANDO & GUSTAVO) ✅:**
    *   **Conta Armando (`sinkando@gmail.com`):** Assinatura formalmente **cancelada** em `Minha assinatura` (bloqueando renovação de `10/01/2027`) e ticket **`#XWQ24R`** aberto exigindo estorno da cobrança indevida de `R$ 159,00` de `10/12/2026` (plano B: `Reportar problema` no Nubank).
    *   **Conta Gustavo:** Auditada em janela anônima e confirmada como **`Suspenso`** (encerramento `19/12/2026`, zero risco de cobrança) com fatura de `19/11/2026` já **`Estornado`**.
*   **🎯 PRÓXIMAS TAREFAS (11/12/2026 — VIRADA OFICIAL + `DR. COUNTER` + `/admin/arquitetura`):**
    1. **Finalizar emissão do `e-CNPJ A1 (.pfx)` (Protocolo `vhx-zkkm-fh9`):** Gustavo recupera código de 6 dígitos no **app Syn** (biometria facial) ➔ baixar `.pfx` + definir senha ➔ subir no Bling + guardar no Cofre (`Assinaturas & Certificados` + `Certificados & Fiscal`).
    2. **Teste E2E Real de Venda + 1ª NF-e de Homologação (SEFAZ-ES):** Vitrine (`CartDrawer` + Frete) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ Esteira `Depto 02` ➔ 1ª NF-e Homologação no Bling ➔ `Depto 04` Dimona.
    3. **Rota Oficial `/admin/arquitetura`:** Renomear rota `/admin/engenharia` ➔ **`/admin/arquitetura`** (Armando é Arquiteto), mantendo redirect automático de `/admin/engenharia` para compatibilidade.
    4. **Plano de Implantação — Fluxo de Caixa Real + `Dr. Counter` (`Depto 02 · Financeiro`):**
       * **Fase 1:** `/api/financeiro/fluxo-caixa` (Entradas reais MP + Taxas MP + Saídas Dimona + Custos Fixos da Matriz + **Termômetro Teto MEI `R$ 81.000/ano`**) + card retrátil `Fluxo de Caixa Real` no `Depto 02`.
       * **Fase 2:** **`Dr. Counter`** (`/api/dr-counter/chat` — Agente Contador IA Especialista da AVA em Gemini sob demanda, com leitura viva do Fluxo de Caixa + NF-es Bling + MEI/CRT 4 + SEFAZ-ES + PoD Dimona + Reforma Tributária IBS/CBS) + card retrátil no `Depto 02`.
       * **Fase 3 (Pós-1ª NF-e):** Espelhamento opcional de `Contas a Receber / Contas a Pagar` via API v3 do Bling.
    5. *(Refino UX opcional):* Exibir o feedback do botão `Testar Token Mercado Pago` também inline no sub-card do `Depto 03`.

---

## 1.0-AAAAAAAAAAAAAAA. Histórico da Sessão Anterior (09–10/12/2026 · Noite/Madrugada)

*   **🔐 DEPTO 01 · JURÍDICO — COFRE UNIFICADO DA EMPRESA (SUBPASTAS DE ARQUIVOS + GERENCIADOR DE SENHAS AES-256 + SENHA MESTRA + AUTO-TRAVA 15 MIN) VALIDADO AO VIVO EM PRODUÇÃO ✅:**
    *   **Motor Criptográfico & Persistência Privada ([`src/lib/companyVault.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/companyVault.ts) & [`.gitignore`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/.gitignore)):** Senha Mestra em `scrypt` + salt, cookie `HttpOnly` assinado via `HMAC-SHA256` válido por 15 minutos com cronômetro regressivo + botão **`🔒 Trancar Cofre`**, arquivos salvos fora de `public/` em `data/company-docs/<subpasta>/`, downloads protegidos em [`/api/juridico/empresa/vault/[id]`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/juridico/empresa/vault/%5Bid%5D/route.ts) e senhas corporativas cifradas em **`AES-256-GCM`** no PostgreSQL (`ava_company_vault_v1`).
    *   **Interface no Card `Documentos da Empresa` ([`src/app/admin/juridico/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/juridico/page.tsx)):** Aba **`📁 Arquivos em Subpastas`** (6 subpastas padrão + `+ Nova Subpasta`) e Aba **`🔑 Senhas & Acessos`** (7 categorias + `Obs. / 2FA` + `Mostrar/Ocultar` + `Copiar`). Validado ao vivo em `https://avasemlimites.com.br/admin/juridico`.
*   **🧹 FAXINA DE CÓDIGO & CSS (`🪡 Minimal Change Engineer` + `🏛️ Software Architect`) — 3 LOTES EXECUTADOS E COMPILADOS ✅:**
    *   Removidos **12 arquivos órfãos/legados** (antigo `DashboardClient` + `dashboard.module.css` do StarINK, `StockClient` + `stock.module.css`, `HeroVideo`, `LogoutButton`, `DimonaMockupStudio` shim, e rota antiga `/admin/financeiro/assinaturas` + `/api/financeiro/subscriptions` + `subscriptionsData.ts`), mais 3 `revalidatePath('/admin/stock')` órfãos.
    *   Removidas **105 regras CSS mortas (~977 linhas)** em 8 `.module.css` ativos (`admin-cockpit.module.css` reduzido de `1.945 ➔ 1.467` linhas; `design-system.module.css` de `228 ➔ 74` linhas).
    *   **Renomeação Global:** `Arquivados` ➔ **`Central de Arquivos`** em [`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx), [`DepartmentInboxTray.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/DepartmentInboxTray.tsx) e todas as mensagens/links do painel.
*   **🎨 `AvaMockupStudio` — EVOLUÇÃO COMPLETA PADRÃO DIMONA/PHOTOSHOP ([`AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx) & [`/api/admin/product-grid`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts)) ✅:**
    *   **Motor de Arraste & Redimensionamento Cirúrgico:** Redimensionamento ancorado no **canto oposto**, arraste 1-para-1 **sem zona morta nas bordas**, **imã de centralização horizontal** com linha guia azul, fim do teletransporte acidental, alças proporcionais ao zoom, `touchAction: 'none'` e **cache da camiseta tingida (60 FPS reais)**.
    *   **Agrupamento Estilo Photoshop (`Shift + Clique` ou botão `Agrupar Arte + Logo`):** Caixa unificada roxa (`#7C3AED`) para mover, redimensionar proporcionalmente e ajustar com as setas do teclado **Arte + Logo juntas** como 1 peça só.
    *   **Slider de Espectro Total (`0°` Vermelho ➔ `360°` Violeta) + `Original | Branco | Preto`:** Recolore a camada ativa em tempo real (na Arte preserva luz/sombra/penas via HSL; na Logo pinta cor sólida nítida), substituindo o card redundante `Variação Adaptativa da Arte` (removido mantendo `☑ Remover fundo claro da arte + suavizar bordas` dentro do card de Cor).
    *   **Nitidez & Bordas:** Base `100%` calibrada para **`540px`** (antigo `160%`) com passos de `+60%` até `400%`, **Canvas `3× DPR` (`1800×2220 px`)** + **Filtro Gaussiano 3×3 exclusivo no Alpha do contorno** para eliminar serrilhado em malha escura.
    *   **Camisas Salvas (`Salvar Arte Aplicada` · máx. 10 + Busca + Auto-Arquivamento) + Multi-seleção Livre de Cores + Auto-Save da Bancada (`localStorage`) + `Limpar Mockup`:** Persiste receita completa no PostgreSQL (`ava_studio_saved_mockups_v1`), restaura em 1 clique, mantém a bancada intacta após deploy/F5 e permite marcar/desmarcar múltiplas cores livremente.
*   **🔎 ALINHAMENTOS OPERACIONAIS & FORNECEDORES:**
    *   **Mercado Pago Developers:** Confirmado no assistente oficial do Mercado Pago que o **`Access Token` de Produção (`APP_USR-...`)** precisa ser gerado logado na conta **titular (Gustavo)** ➔ Gustavo gera amanhã e cola no nosso Cofre do Jurídico.
    *   **Auditoria de Bermudas PoD (Verão):** Confirmado que Dimona e Reserva INK não têm bermudas no PoD; Nexora Drop descartada (site quebrado e sem bermuda); HotPrinti tem Short Praia/Bermuda Moletom mas com reputação **Ruim (~5,5/10)** no Reclame Aqui (atrasos/suporte). Decisão mantida: inaugurar 100% blindado com **Dimona** (Estonadas + Regatas/Croppeds no verão).
*   **Validação Técnica:** `npm run build` e `npx tsc --noEmit` aprovados com **0 erros (`Exit code 0`)**.
*   **🎯 PRÓXIMAS TAREFAS (10/12/2026 — VIRADA OFICIAL DE PRODUÇÃO):**
    1. **Gustavo gerar `MERCADOPAGO_ACCESS_TOKEN` (`APP_USR-...`)** na conta titular PJ do Mercado Pago e colar no Cofre (`/admin/juridico`) ➔ colocar no `.env` + deploy + testar em `Depto 03 · Arquitetura & TI`.
    2. **Subir `e-CNPJ A1 (.pfx)` novo no Bling** e anotar validade no `Depto 01 · Jurídico` (e guardar cópia no Cofre `Assinaturas & Certificados`).
    3. **Teste E2E Real de Venda (R$ 1,00 / peça teste):** Vitrine (`CartDrawer` + Frete) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ Esteira `Depto 02` ➔ Emissão real da 1ª NF-e no Bling ➔ `Depto 04` Dimona.

---

## 1.0-AAAAAAAAAAAAAA. Histórico da Sessão Anterior (09/12/2026 · Madrugada)

*   **🎨 DEPTO 07 · MOTOR JSON VISUAL v2 (8 BLOCOS PUROS) + `AvaMockupStudio` MULTI-FORNECEDOR + 2ª CAMADA DE LOGO + ZOOM 400% RETINA ✅:**
    *   **Novo Motor `Prompt to Image` — JSON Visual v2 ([`src/lib/artworks.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/artworks.ts), [`src/app/api/atelier/magnific/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts) & [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx)):**
        *   Substituídas as 26 chaves filosóficas/industriais pelo schema limpo **`VisualPromptV2`** com **8 blocos visuais puros** (`style_and_medium`, `subject`, `composition`, `camera_and_optics`, `lighting`, `color_palette`, `textures_and_details`, `background`) + **`9. typography`** (opcional) + `+ Extras`, eliminando 100% de jargões de gráfica/tecido e telemetria que confundiam o Magnific.
        *   Nova ação `DECOMPOSE_REFERENCE_TO_VISUAL_V2` via **Gemini Vision** (`analyzeImageToVisualPromptV2`) gerando leitura visual objetiva dos pixels + tradução fiel 1-para-1 em `synthesizeMagnificEnglishPrompt` (sem resumir/descartar edições do Diretor Criativo).
        *   Removido o apêndice industrial (`PRINT PRODUCTION SPEC`) em `handleGenerateArt` e liberado o botão **`Visualizar JSON`** diretamente no Passo 5.
        *   **Validado ao vivo pelo Genera em produção** (teste do Flamingo aquarelado: fidelidade cirúrgica ao JSON de Leitura!).
    *   **`AvaMockupStudio` — Arquitetura Multi-Fornecedor + 2ª Camada Exclusiva de Logo + Zoom 400% ([`src/lib/supplierTemplates.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/supplierTemplates.ts) & [`src/app/admin/marketing/AvaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/AvaMockupStudio.tsx)):**
        *   Studio renomeado para **`AvaMockupStudio`** (mantido re-export de compatibilidade em [`DimonaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/DimonaMockupStudio.tsx)) com **Dropdown de Template do Fornecedor** (`Dimona A3 · 29×42cm · 300 DPI · 3508×4961px` e `Reserva INK · 35×45cm · 300 DPI · 4200×4800px` já plugados).
        *   **2ª Camada Exclusiva de Logo da Marca** independente para **Frente e Costas**: **Drag & Drop** direto para dentro do tracejado vermelho, botão 1-clique **`+ Logo AVA`** ([`LOGO-SEM-LIMITES-PRETO.svg`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/LOGO-SEM-LIMITES-PRETO.svg)), **`Subir Logo`**, **`Preto/Branco auto`** (adapta automaticamente para branco em malha escura e preto em malha clara), seleção por clique com 4 alças de redimensionamento, arrasto, setas do teclado (`← → ↑ ↓`), atalho `Nuca / Gola` nas costas, `Remover Logo` (`Delete`/`Backspace`) e **exportação 300 DPI unificada** (Camada 1 + Camada 2 no mesmo PNG transparente).
        *   **Suavização de borda (*smoothstep alpha feathering* + descontaminação de halo branco)** no recorte de fundo claro da Camada 1 para eliminar serrilhado em camisetas escuras.
        *   **Zoom 6 níveis em passos de 60%** (`100% | 160% | 220% | 280% | 340% | 400%`) com **Canvas 2× Retina (`1200×1480 px` internos)** e auto-centralização na área do peito.
        *   Validado ao vivo pelo Genera em `https://avasemlimites.com.br/admin/marketing` (Flamingo + logo `ava` em branco na Estonada Preta!).
    *   **Validação Técnica:** `npx tsc --noEmit` aprovado com **0 erros TypeScript (`Exit code 0`)**.
    *   **🎯 PRÓXIMAS TAREFAS (09/12/2026 — REFINO STUDIO + VIRADA OFICIAL DE PRODUÇÃO):**
        1. **`AvaMockupStudio` — Multi-seleção livre de cores:** Permitir marcar/desmarcar 2 ou mais cores específicas (ex.: `Preto Estonado` + `Off-White`) sem ficar restrito a "apenas 1 cor" ou "todas".
        2. **Subir `e-CNPJ A1 (.pfx)` novo no Bling** (após videoconferência do Gustavo às 16:00h) e anotar validade no `Depto 01 · Jurídico`.
        3. **Gerar `MERCADOPAGO_ACCESS_TOKEN` (`APP_USR-...`)** assim que o Mercado Pago aprovar a conta PJ (e cadastrar Armando como Colaborador Administrador) ➔ colar no `.env` + rodar deploy.
        4. **Teste E2E Real de Venda (R$ 1,00 / peça teste):** Vitrine (`CartDrawer` + Frete) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ Esteira `Depto 02` ➔ Emissão real da 1ª NF-e no Bling ➔ `Depto 04` Dimona.

---

## 1.0-AAAAAAAAAAAAA. Histórico da Sessão Anterior (08/12/2026 · Tarde/Noite)

*   **⚡ BLING ERP v3 CONECTADO AO VIVO EM PRODUÇÃO + MERCADO PAGO CHECKOUT PRO INTEGRADO COM FRETE REAL + DOCUMENTAÇÃO ATUALIZADA ✅:**
    *   **Bling ERP API v3 (OAuth 2.0) — 100% Conectado e Homologado em Produção (`https://avasemlimites.com.br`):**
        *   Criada conta Bling da **AVA Sem Limites** (30 dias grátis · Plano Cobalto ~R$ 60/mês) configurada corretamente como **MEI (`CRT 4`)**, CNPJ `55.197.681/0001-11`, IE `084432438`, CNAE `4781400`, e-mail `avasemlimites@gmail.com` e logo oficial da AVA ([`public/imagens/LOGO-SEM-LIMITES-PRETO.svg`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/LOGO-SEM-LIMITES-PRETO.svg) ajustada para `400×400` preservando o vetor original).
        *   Criado Aplicativo Privado **`AvaSemLimites`** no Bling com 8 escopos (`Clientes e Fornecedores` + Gerenciar, `Notas Fiscais` + Emissão NF-e, `Pedidos de Venda` + Gerenciar, `Produtos` + Gerenciar) e OAuth 2.0 conectado ao vivo em produção (`Bling Conectado` validado no painel!).
        *   Implementado motor nativo [`src/lib/blingClient.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/blingClient.ts) (auto-refresh no PostgreSQL `ava_bling_oauth_v3`, retry em `401`, `/empresas/me/dados-basicos`, `/nfe`) e rotas [`/api/bling/auth`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/bling/auth/route.ts), [`/api/bling/callback`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/bling/callback/route.ts) (corrigido redirect público atrás do Nginx via `NEXTAUTH_URL`) e [`/api/bling/nfe`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/bling/nfe/route.ts) (puxando CPF/endereço real do checkout automaticamente).
        *   **Divisão Societária Respeitada nos 3 Departamentos:**
            *   **`Depto 03 · Arquitetura & TI` ([`EngenhariaClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/engenharia/EngenhariaClient.tsx)):** Sub-card técnico `Integração Bling ERP v3 — OAuth 2.0` (`Conectar / Testar / Desconectar`) + sub-card `Gateway Mercado Pago (Checkout Pro)` com status ao vivo e botão `Testar Token Mercado Pago` ([`/api/mercadopago/status`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/mercadopago/status/route.ts)).
            *   **`Depto 02 · Financeiro, Fiscal & ERP` ([`financeiro/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/financeiro/page.tsx) — Titular: Flávio):** Novo **4º card retrátil** (nasce recolhido): **`Fiscal & NF-e (Bling ERP)`** — fila de pedidos aguardando NF-e (`Criar Rascunho NF-e` / `Emitir NF-e SEFAZ`) + tabela ao vivo de NF-es com links DANFE/XML.
            *   **`Depto 04 · Produção` ([`producao/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/producao/page.tsx) — Titular: Armando):** Status ao vivo do Bling no Card 3 + atalhos para `Depto 02` e `Depto 03`, e selo fiscal na Fase 1 da Esteira.
    *   **Mercado Pago Checkout Pro (PIX + Cartão + Frete Real) — 100% Codificado (Aguardando Aprovação da Conta PJ):**
        *   Decisão estratégica homologada: **Mercado Pago** no arranque (liquidez imediata para pagar a Dimona sem empatar capital de giro). Gustavo já enviou a documentação/KYC da conta PJ (análise de até 24h).
        *   Implementado cliente nativo [`src/lib/mercadopagoClient.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/mercadopagoClient.ts) (`shipments.cost` + validação anti-fraude `/v1/payments/{id}`), webhook [`/api/webhooks/mercadopago`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/webhooks/mercadopago/route.ts) (marca pedido `paid` e injeta automaticamente na Esteira `1_AGUARDANDO_NFE`), página editorial [`/pedido/retorno`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/pedido/retorno/page.tsx) e upgrade do [`CartDrawer.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/CartDrawer.tsx) + [`/api/checkout`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/checkout/route.ts) com **CPF, WhatsApp, CEP ViaCEP + cotação real de frete (`/api/shipping/quote`) somada ao total**.
        *   [`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh) atualizado para sincronizar `BLING_CLIENT_ID`, `BLING_CLIENT_SECRET`, `BLING_REDIRECT_URI` e `MERCADOPAGO_ACCESS_TOKEN` com segurança para a VPS.
    *   **Documentação & Alinhamento Jurídico:**
        *   Reescrito [`docs/INTEGRACOES/HUB_ERP_BLING/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/HUB_ERP_BLING/README.md) para refletir a operação real de produção + mapa dos 5 prints salvos em `docs/INTEGRACOES/HUB_ERP_BLING/Menu_Bling/` (`DAS MEI`, `Logística Reversa`, `Margem por SKU`, etc.).
        *   Auditado certificado existente `PJA1` (Certificavix, vence `23/12/2026`); Gustavo agendou videoconferência de renovação do novo **`e-CNPJ A1 (.pfx)`** para **09/12/2026 às 16:00h** (validade até dez/2027).
        *   Nota de governança: usar sempre **Arquitetura** (não Engenharia) ao se referir ao `Depto 03 · Arquitetura & TI` (Armando é Arquiteto).
    *   **🎯 PRÓXIMAS TAREFAS (09/12/2026 — VIRADA OFICIAL DE PRODUÇÃO):**
        1. **Subir `e-CNPJ A1 (.pfx)` novo no Bling** (logo após videoconferência do Gustavo às 16:00h) e anotar validade no `Depto 01 · Jurídico`.
        2. **Gerar `MERCADOPAGO_ACCESS_TOKEN` (`APP_USR-...`)** assim que o Mercado Pago aprovar a conta PJ (e cadastrar Armando como Colaborador Administrador) ➔ colar no `.env` + rodar deploy.
        3. **Teste E2E Real de Venda (R$ 1,00 / peça teste):** Vitrine (`CartDrawer` + Frete) ➔ Mercado Pago Checkout Pro (PIX) ➔ Webhook ➔ Esteira `Depto 02` ➔ Emissão real da 1ª NF-e no Bling ➔ `Depto 04` Dimona.

---

## 1.0-AAAAAAAAAAAA. Histórico da Sessão Anterior (07–08/12/2026)

*   **🏁 8 DE 8 DEPARTAMENTOS PADRONIZADOS + PRONTO PARA MODO DE PRODUÇÃO (DIMONA API v2 300 DPI + IMPORTADOR SEGURO DE SKUs + PÁGINA DE COMPRA PoD + HERO P&B HALFTONE + DESIGN SYSTEM NO ATELIER + DEPLOY ACELERADO) ✅:**
    *   **Migração Global da API Gemini (`gemini-2.5-flash` descontinuado ➔ `gemini-3.5-flash-lite`):**
        *   Atualizada a cadeia de modelos (`['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview']`) em [`/api/dr-lex/chat`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/dr-lex/chat/route.ts), [`/api/sac/eva`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/sac/eva/route.ts), [`/api/atelier/magnific`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts) e [`/api/atelier/instagram`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/instagram/route.ts).
    *   **Anexos da Sala de Reuniões & Biblioteca de Mídias (Correção Definitiva de 404 em Produção):**
        *   Anexos do chat movidos para `data/boardroom-docs/` servidos via [`/api/admin/boardroom/files/[filename]`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/boardroom/files/%5Bfilename%5D/route.ts) (com fallback legado) e excluídos do Git via `.gitignore` (junto com `docs/DOCS_EMPRESA/`).
        *   Biblioteca de Mídias ([`MediaLibraryClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/MediaLibraryClient.tsx)) ganhou botão `Excluir` visível em cada card, associação de mídia via REST ([`/api/admin/media/associate`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/media/associate/route.ts)), suporte a vídeo em [`/api/media/[filename]`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/media/%5Bfilename%5D/route.ts) e remoção do redirecionamento forçado para `/admin/stock` ao salvar no Grid Manager.
        *   **Sala de Reuniões ([`BoardroomPopup.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/BoardroomPopup.tsx)):** Compartilhamento de tela agora abre em **Tela Cheia (Cinema Overlay)** automaticamente para todos os participantes com opção `Minimizar p/ 4 Vídeos`.
        *   **Eva SAC ([`atendimento/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atendimento/page.tsx)):** Inicia conectada por padrão com saudação imediata.
    *   **Vitrine Pública (`/`) & Página de Compra Print-on-Demand (`/produtos/[slug]`):**
        *   **Hero Editorial P&B + Halftone Oblíquo:** Criada cópia P&B `public/imagens/HERO/hero-orange-vitoria-bw.png` (preservando a original `hero-orange-vitoria.png`) com retícula halftone oblíqua (`305deg`) em [`src/app/page.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.module.css).
        *   **Aposentadoria do Estoque Manual (`/admin/stock` ➔ `/admin/grid-manager`):** Removidas travas artificiais de estoque no produto e no checkout (operação 100% PoD sob demanda).
        *   **Upgrade da Página do Produto ([`ProductDetailsClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/%5Bslug%5D/ProductDetailsClient.tsx), [`/api/shipping/quote`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/shipping/quote/route.ts) & [`dimonaProductSpecs.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaProductSpecs.ts)):** Bolinhas de cor Dimona clicáveis (com correção para nunca virar para foto de costas quando não houver foto específica da cor), seletor de quantidade + `COMPRAR`, calculadora real de frete por CEP (ViaCEP + Dimona API + fallback RJ) e 3 abas técnicas automáticas (`Composição | Medidas | Instruções de Lavagem`).
    *   **Depto 07 (`Marketing de Produto`) — Studio Técnico 300 DPI + Fluxo Direto de Arte Local + 568 SKUs Reais Dimona:**
        *   Gerados 2 moldes mestres transparentes de camiseta algodão branca sem dobras (`public/imagens/mockups/tshirt_master_front.png` e `tshirt_master_back.png`, com cópias em `docs/MOLDES_CAMISETA_AVA/`).
        *   [`DimonaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/DimonaMockupStudio.tsx): Auto-Trim de bordas transparentes, 4 alças de redimensionamento nos cantos + arrasto fluido, tingimento 3 camadas por hex real Dimona e exportação dos `designs[]` em **300 DPI A3 (`3508 × 4961 px`)**.
        *   [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx): Botão **`Enviar Arte / Referência Local`** no Passo 3 agora envia a arte pronta **direto para o retângulo vermelho do Mockup** (`asDirectArt = true`) seguindo o fluxo normal (SHA-256 + lista de artes salvas + Studio + Grade); rotação automática > 10 artes para `Arquivados > 🎨 Artes` + botão `Excluir`; corrigido envio do par probatório (`Imagem` + `SHA-256`) ao Jurídico.
        *   **SKUs Oficiais Dimona (12 dígitos):** Integrados em [`dimonaOfficialSkus.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaOfficialSkus.ts) e [`dimonaSkuCatalog.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaSkuCatalog.ts) com sincronização viva via `/api/admin/dimona-skus`.
    *   **Design System, Reorganização dos Deptos 03 & 08 e Padronização Global de Acordeões:**
        *   Corrigido layout (`adminStyles.adminLayout`) nas páginas `design-system`, `media` e `grid-manager`.
        *   [`DesignSystemForm.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/design-system/DesignSystemForm.tsx): Cards retráteis full-width, `--font-collection-title`, prévia ao vivo do título da coleção ativa, troca de fonte ao vivo por `:hover` e **setas do teclado (`↑`/`↓`)**, `Exotc350` no topo e **Instalador de Fontes Customizadas** ([`/api/fonts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/fonts/route.ts)).
        *   **`Depto 03 · Arquitetura & TI` ([`engenharia/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/engenharia/page.tsx) & [`EngenhariaClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/engenharia/EngenhariaClient.tsx)):** Padronizado em 3 cards recolhidos, trazendo a `Portaria da Loja (SiteLockControl)` para dentro do Depto 03.
        *   **`Depto 08 · Atelier` ([`atelier/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atelier/page.tsx)):** `Design System` movido como **4º card retrátil** (por harmonizar fontes/cores direto com a vitrine); `InstagramPublisherCard` agora lista também as `savedArts` do Depto 07; sincronização do nome da coleção ativa no `SAVE_COLLECTION_CHARTER_DRAFT`.
        *   **Padrão Global 8/8:** Todos os acordeões de todos os 8 departamentos nascem **recolhidos por padrão (`useState(false)`)**.
    *   **Faxina Final do `Depto 04 · Produção & Fornecedores` ([`producao/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/producao/page.tsx)) + Importador Seguro de Planilha Dimona:**
        *   Padronizado em 3 cards full-width recolhidos:
            1. **`Esteira de Produção — Pedidos na Fábrica`** (4 fases: `1 · Aguardando NF-e (Bling)` ➔ `2 · Em Estamparia (Dimona)` ➔ `3 · Controle de Qualidade` ➔ `4 · Aguardando Coleta` ➔ `SAC`).
            2. **`Grade Técnica Pronta p/ Fábrica (Fonte: Depto 07)`** com inspetor JSON `POST /api/v2/order`.
            3. **`Fornecedores & Integrações (Dimona · Bling ERP)`** com consulta direta na API Dimona e **Importador & Auditor Seguro de Planilha de SKUs (`.xlsx` / `.csv`)** ([`dimonaSkuStore.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaSkuStore.ts) & [`/api/admin/dimona-skus`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/dimona-skus/route.ts)) em Node.js puro (zero dependências): detecção inteligente de cabeçalhos, Pré-Auditoria Dry-Run com diff (`+ Novos`, `✏️ Alterados`, `− Removidos`), alerta de peças da Grade impactadas, trava automática de incompatibilidade de layout e **Backup/Rollback em 1 clique**.
    *   **Otimização do Deploy ([`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh)):**
        *   Passa a pular `npm install` e `npx prisma db push` quando `package.json`/`package-lock.json` e `prisma/schema.prisma` não foram alterados, eliminando ~2 minutos de espera por deploy.
    *   **Validação Técnica:** `npx tsc --noEmit` aprovado com **0 erros TypeScript (`Exit code 0`)**; parser nativo `.xlsx` testado com sucesso direto na planilha oficial `Dropsimples _ Catálogo de SKU's .xlsx` (598 SKUs válidos em 33 modelos).
    *   **🎯 PRÓXIMAS TAREFAS (ENTRADA EM MODO DE PRODUÇÃO):**
        1. **Deploy das conquistas locais na VPS Contabo** (ato soberano do Genera via `git push` + `./scripts/deploy.sh`).
        2. **Assinatura & Integração Real do Bling ERP v3 + e-CNPJ A1** (emissão automática de NF-e Modelo 55 ligada ao checkout e à esteira do Depto 04 ➔ Dimona).
        3. **Integração de Pagamento em Produção + Teste E2E Real de Venda** (Vitrine ➔ Checkout ➔ NF-e Bling ➔ `POST /api/v2/order` Dimona ➔ Webhook ➔ SAC) para abertura oficial da loja.

---

## 1.0-AAAAAAAAAAA. Histórico da Sessão Anterior (05/12/2026)

*   **🏛️ FRONTEIRA DEFINITIVA `DEPTO 07` ➔ `DEPTO 08` + FAXINA COMPLETA DO ATELIER + GRADE `1 CARD = 1 COR` (CARROSSEL DE SKUs) + STUDIO TÉCNICO DE PRECISÃO (RECORTE ALPHA, VARIAÇÕES ADAPTATIVAS, ZOOM FIXO 100–150%, SETAS DO TECLADO, NOMEAÇÃO DE ARTES & BANCADA LIMPA) ✅:**
    *   **Separação Conceitual & Industrial Homologada (`Depto 07` vs. `Depto 08`):**
        *   **`Depto 07 · Marketing de Produto` (`/admin/marketing`):** Responsável por todo o **pacote técnico/industrial** pronto para fabricação junto ao `Depto 04 · Produção` — Concepção & Mix Dimona, Arte 300 DPI + SHA-256 (`Depto 01 · Jurídico`), **Variações Adaptativas** (`Fundo Claro` · `Fundo Escuro` · `+ Variante Especial`), **Mockup Técnico (Guia de Fábrica plano sem dobras)** e **Prévia Técnica da Grade**.
        *   **`Depto 08 · Atelier Criativo & Mídias` (`/admin/atelier`):** Responsável exclusivamente pela **Apresentação Artística dos Produtos** — recebe as peças técnicas em **1 Card por Cor**, gera sob demanda o **Mockup de Vitrine** *(modelo vestindo com dobras reais)* e o **Lookbook 9:16** *(modelo em pose elegante + cenário)* com economia 5× (1 geração cobre todos os tamanhos da cor) e faz a curadoria/publicação na **Vitrine Oficial (`/`)**.
    *   **Faxina Cirúrgica do `Depto 08 · Atelier` ([`atelier/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atelier/page.tsx)) ✅:**
        *   Cabeçalho padronizado exatamente igual ao Depto 07 (`Depto 08 · Atelier Criativo & Mídias` + `Titular: Tripoint`), removidos Card de Agentes e o gerador antigo já resolvido no Depto 07.
        *   Preservados com **100% das suas funcionalidades** e evoluídos para **3 Cards horizontais retráteis**:
            1. **`Projetos e Coleções`:** listagem/criação de coleções (`/api/collections`), `Abrir Grid Manager da Vitrine ↗`, `Ver Loja Pública ↗`, `Editar Grid & Produtos ↗` e `Definir como Vitrine Ativa`.
            2. **`Biblioteca Geral de Mídias`:** acesso direto ao visualizador de 9 colunas (`/admin/media`) com Lightbox e gestão de mídias da coleção.
            3. **`Instagram — Preview 3×3 & Agente Publicador` ([`InstagramPublisherCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atelier/InstagramPublisherCard.tsx) & [`/api/atelier/instagram`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/instagram/route.ts)):** Puxa qualquer peça do Depto 07, gera legenda/hashtags com Gemini, exibe **Preview Real 3×3 do `@avasemlimites`**, atalho **`Agendar +5 min`** com cronômetro ao vivo e disparo automático, chave segura **`Modo Simulação`** ⇄ **`Publicação Real (Meta Graph API v21.0)`** (`INSTAGRAM_BUSINESS_ACCOUNT_ID` + `INSTAGRAM_ACCESS_TOKEN`).
    *   **Grade Agrupada `1 Card = 1 Cor` + Carrossel de Tamanhos/SKUs ([`ProductGridGallery.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductGridGallery.tsx), [`productGrid.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/productGrid.ts), [`/api/admin/product-grid`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts) & [`marketing-studio.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/marketing-studio.module.css)):**
        *   Eliminada a repetição de cards por tamanho: cada cor gera **1 único Card** (até 6 cores em 1 linha limpa) com **Carrossel `‹ P · M · G · GG · XGG ›`** em 1 linha que mantém a imagem fixa e atualiza instantaneamente `Dimona:` (`dimona_sku_id`), `Cód. AVA:` e o inspetor `JSON` (`POST /api/v2/order`).
        *   Suporte dual no mesmo componente: `mode="technical"` no Depto 07 (`Arte | Fábrica` + `JSON` + atalho `Apresentação Artística (Depto 08) ➔`) e `mode="atelier"` pronto para integrar quando desenharmos os cards artísticos do Depto 08.
    *   **Studio Técnico de Precisão & Variações Adaptativas ([`DimonaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/DimonaMockupStudio.tsx) & [`dimonaSkuCatalog.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaSkuCatalog.ts)):**
        *   **Recorte Transparente Real da Camiseta Base (`buildCutoutGarmentCanvas` via BFS flood-fill):** Corrigido definitivamente o bug da camiseta preta sumindo no fundo preto — agora o palco permanece sempre claro (`#F7F7FA`) e somente a silhueta da camiseta é tingida (validado visualmente em **Verde Musgo, Branco e Preto**!).
        *   **Variações Adaptativas (`Auto` · `Fundo Claro` · `Fundo Escuro` · `+ Variante Especial`):** Remoção automática do fundo claro/creme da arte (validado ao vivo com a Coruja 100% recortada na malha!), inversão 1-clique para artes P&B em fundos escuros e upload opcional de variante especial.
        *   **Bolinhas de Cor Clicáveis (Padrão Studio Dimona / Reserva INK):** 1 clique veste a camiseta na cor na hora + botão `Selecionar todas` + botão **`Limpar / Nova Cor`**.
        *   **Ajuste Fino pelas Setas do Teclado (`←` `→` `↑` `↓`):** Passo milimétrico de `0,5%` por teclada (`2%` com `Shift`), sem rolar a página.
        *   **Zoom Fixo `100%` a `150%` (`−` / `+` de 10 em 10%):** Removido o zoom de rodinha; o card e a coluna do palco ampliam fisicamente na horizontal e vertical (`360px` ➔ `540px`) mantendo foco automático no canvas para as setas do teclado.
        *   **Catálogo Automático de Cores & Tamanhos:** Enriquecido `dimonaSkuCatalog.ts` com `dimona_pima_tshirt`, 9 cores do `dimona_prime_tshirt` e paletas completas.
    *   **Nomeação Clara das Artes Recuperáveis & Bancada Limpa para Nova Arte ([`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx) & [`/api/admin/product-grid`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts)):**
        *   Persistência de metadados (`ava_saved_arts_meta_v1` no PostgreSQL) + botão **`Salvar Nome na Lista`** (`RENAME_SAVED_ART`), exibindo nomes legíveis no dropdown `Recuperar Arte Salva` (ex.: `Coruja Geométrica (OP01) · 300 DPI — 05/12, 18:45`) e restaurando imagem + Nome + Código + SHA-256.
        *   Botão **`+ Nova Arte (Limpar Bancada)`** + filtro **`Mostrar só {código}` ⇄ `Ver todas salvas`**: limpa Palco, Studio Técnico e Prévia da Grade para a próxima arte (`OP01` ➔ `OP02`) preservando 100% dos dados salvos no banco e no Depto 08.
    *   **Faxina & Nova Arquitetura do `Depto 05 · SAC` ([`atendimento/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atendimento/page.tsx) & [`/api/sac/eva`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/sac/eva/route.ts)) ✅:**
        *   Cabeçalho padronizado (`Depto 05 · SAC` + `Titular: Gustavo`) com 3 Cards horizontais retráteis 100% em português:
            1. **`Atendimento ao Cliente` (Eva da AVA — Atendente IA + Base de Conhecimento):** Botão `Conectar Eva / Desconectar` sob demanda (0 consumo ocioso), saudação automática por horário (*"Bom dia / Boa tarde / Boa noite, eu sou a Eva do Atendimento, em que posso ajudá-lo?"*), anexo de foto, Base de Conhecimento editável persistida no PostgreSQL (`ava_sac_knowledge_base_v1`) e **Agente Discriminador** (Gemini) que tria automaticamente em: `Informação (Eva Resolve)` · `Troca por Defeito (Foto obrigatória ➔ Fornecedor Dimona)` · `Troca por Insatisfação (Tamanho/Cor ➔ SAC Gustavo)` · `Devolução (Art. 49 CDC ➔ Estorno Financeiro Depto 02 + Motivo para Depto 06 Marketing de Vendas)`.
            2. **`Fila de Ocorrências — Trocas & Devoluções`:** Lista persistida no PostgreSQL (`ava_sac_tickets_v1`), filtros por destino, foto anexada, tag de motivo para o `Depto 06`, botão `Copiar Protocolo p/ Fornecedor (Dimona)` (`atendimento@camisadimona.com.br`), aprovação de Vale-Troca e encaminhamento de Estorno ao Financeiro (`Depto 02`).
            3. **`Acompanhamento de Entregas — Pós-Coleta`:** Mantém intacta a esteira pós-coleta (`5_COLETADO_SAC` ➔ `ENTREGUE_AO_CLIENTE`) e a consulta rápida GraphQL Intelipost/J&T.
    *   **Faxina & Nova Arquitetura do `Depto 06 · Marketing de Vendas` ([`vendas/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/vendas/page.tsx) & [`/api/vendas/campanhas`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/vendas/campanhas/route.ts)) + Migração dos 10 Canais para o `Depto 03` ([`engenharia/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/engenharia/page.tsx)) ✅:**
        *   Cabeçalho padronizado (`Depto 06 · Marketing de Vendas` + `Titular: Gustavo`) com 3 Cards horizontais retráteis:
            1. **`Análise de Trocas & Devoluções — Fonte: SAC (Eva)`** (no topo): Consome automaticamente `/api/sac/eva`, agrupa os motivos (*"Por que devolveu/trocou?"*) e exibe a lista completa de ocorrências.
            2. **`Relatório de Vendas Reais — Fonte: Financeiro / NF-es`:** Faturamento real em NF-e, Mais Vendido, Cor/Modelo líder, Menos Vendido, ROAS Real (`NF-e ÷ Verba`) e tabela de pedidos faturados.
            3. **`Gestão de Campanhas, Tráfego Pago & Cupons`:** CRUD persistido no PostgreSQL (`ava_vendas_campanhas_v1`) para campanhas, canais, cupons e verba investida.
        *   **Tabela `Arquitetura dos 10 Canais de Vendas Nacionais`** movida do Depto 06 para o final do **`Depto 03 · Arquitetura & TI`** (para refinar junto na faxina do Depto 03).
    *   **Validação Técnica:** `npx tsc --noEmit` validado com **0 erros TypeScript (`Exit code 0`)**.
    *   **🎯 PRÓXIMAS TAREFAS (06/12/2026):**
        1. **Faxina Desktop dos últimos 2 departamentos:** **`Depto 03 · Arquitetura & TI`** (incluindo refino da tabela de 10 Canais) e **`Depto 04 · Produção & Fornecedores`** (Laudo Real Dimona + envio `POST /api/v2/order`).
        2. **Refinos pontuais:** Avaliar trazer o **Copiloto de Otimização / Refinamento de Prompt** para o Passo 5 do `Depto 07`, conectar a Apresentação Artística (`Mockup Vitrine` + `Lookbook 9:16`) no `Depto 08` e revisar diagramação no `Depto 01 · Jurídico`.
        3. **Chat / Sala de Reuniões ➔ Operação Mobile ➔ Validação E2E final.**

---

## 1.0-AAAAAAAAAA. Histórico da Sessão Anterior (04/12/2026)

*   **🎨 DEPTO 07 · MARKETING DE PRODUTO (`/admin/marketing`) — FAXINA COMPLETA + MOTOR `PROMPT TO IMAGE` COM GEMINI VISION + STUDIO DE MOCKUPS NATIVO AVA (PADRÃO DIMONA) + GALERIA / GRADE DE SKUs + RECUPERAÇÃO 1-CLIQUE ✅:**
    *   **Faxina & Padronização Visual ([`marketing/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/page.tsx)):**
        *   Cabeçalho padronizado exatamente como os Deptos 01 e 02 (`Depto 07 · Marketing de Produto` + `Titular: Tripoint`), excluídos o Card de Agentes e os dois últimos cards legados.
        *   **Card 1 (`COLEÇÃO - Concepção & Dimensionamento`):** Nasce recolhido por padrão, com os 4 campos limpos (`1 - Nome | Estação | Ano`, `2 - Tema`, `3 - Conceito`, `4 - Dimensionamento` com seta retrátil no padrão `cardHeadingNoBorder`) e **apenas 1 botão `Salvar`**.
    *   **Card 2 (`PRODUTO - Prompt to Image, Studio & Grade` — [`ProductBuilderCard.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductBuilderCard.tsx), [`DimonaMockupStudio.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/DimonaMockupStudio.tsx), [`ProductGridGallery.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/ProductGridGallery.tsx) & [`marketing-studio.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/marketing/marketing-studio.module.css)):**
        *   **Passo 2 (6 Tipos Primários de Arte — [`src/lib/artworks.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/artworks.ts) & [`src/lib/productGrid.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/productGrid.ts)):** `Geométrica` *(Arquitetura/Objetos/Op-Art)* · `Abstrata` · `Figura Humana` · `Ser Vivo` · `Orgânica` *(Paisagem/Natureza)* · `Tipográfica`.
        *   **Passo 3 (Imagem de Referência — Freepik/Magnific):** Seletor sutil de quantidade (`18 / 36 / 60 / 100 por pág`), paginação (`‹`/`›`), botão `Fechar ×` e grid expansível sem corte (`aspect-ratio: 1 / 1`).
        *   **Passo 4 (Leitura Visual Real com Gemini Vision — [`/api/atelier/magnific`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts)):** `DECOMPOSE_REFERENCE_TO_MATRIX26` agora envia o buffer real da imagem ao **Google Gemini Vision** (`gemini-3-flash-preview` + fallback `gemini-2.5-flash`), lendo fielmente os pixels reais (testado ao vivo com a foto do Leão).
        *   **Passo 5 (Editor Fotográfico & Cinematográfico em Tela Cheia):** Substituídos os eixos filosóficos por **4 Categorias de Cinema & Fotografia** (`1. Cena & Sujeito`, `2. Câmera & Enquadramento`, `3. Luz, Cor & Contraste`, `4. Traço, Textura & Estampa` + `+ Extras`), exibindo **1 categoria por vez** em **1 único campo editável em 100% da largura**, toggle `Ligada`/`Desligada`, inclusão de **`+ Nova Chave`**, botão **`Salvar`** persistindo no PostgreSQL (`SAVE_WRITING_PROMPT`) e modal opcional **`Visualizar JSON`**.
        *   **Passo 6 (Sintetizador em Inglês + Upscale 300 DPI + SHA-256 + Jurídico + Recuperação 1-Clique):**
            *   [`synthesizeMagnificEnglishPrompt`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts#L211): converte as chaves ligadas em **1 parágrafo cinematográfico em inglês afirmativo** (zero palavras negativas) antes de disparar o Magnific Mystic.
            *   Corrigido o `Upscale 300 DPI Dimona` para ler `/api/media/...` direto do disco (`data/media-uploads/`).
            *   Identificação do hash com **`Nome da Imagem / Arte`** + **`Código da Arte`** (`SHA-256 — {Nome} ({Código})`).
            *   Botão **`Enviar SHA-256 ao Jurídico`** validado em produção: ancora na Blockchain Bitcoin em [`/api/juridico/blockchain`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/juridico/blockchain/route.ts) (`Depto 01 · Jurídico`) e protocola cópia em **`Arquivados > Artes`**.
            *   **Auto-Save (`localStorage`) + Seletor `Recuperar Arte Salva`:** Restaura qualquer arte gravada em `data/media-uploads/` em 1 clique (testado e confirmado ao vivo pelo Genera!).
        *   **Passo 7 (Studio de Mockups Nativo AVA — HTML5 Canvas · R$ 0,00):** Retângulo vermelho tracejado da Área Útil A3 Dimona, arrastar/posicionar, escala, atalhos (`Centralizar`, `Peito/Logo`, `Full A3`), `Frente | Costas`, botão **`Ocultar / Exibir Tracejado`**, **Zoom com rodinha do mouse (`100%`–`260%`)** + `Reset Zoom`, suporte a moldes fotográficos reais lisos (`public/imagens/mockups/tshirt_front_white.jpg` e `tshirt_back_white.jpg` gerados 100% planos/sem dobras) e duplo export automático (`designs[]` + `mocks[]`).
        *   **Passo 8 (Galeria / Grade de Produtos + Roteamento API v2 Dimona — [`src/lib/dimonaSkuCatalog.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/dimonaSkuCatalog.ts), [`/api/admin/product-grid`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/product-grid/route.ts) & [`/api/media/[filename]`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/media/%5Bfilename%5D/route.ts)):** Cards com `[ ● Cor · Produto · Tamanho ]` no topo, palco `Arte | Mockup | Lookbook` (Lookbook 9:16 sob demanda via Magnific), rodapé `Dimona:` (`dimona_sku_id`) + `Cód. AVA:` e inspetor do JSON oficial `POST /api/v2/order` pronto para o **`Depto 04 · Produção`** (Armando / Genera).
    *   **Validação Técnica:** `npx tsc --noEmit` validado com **0 erros TypeScript (`Exit code 0`)**.
    *   **🎯 PRÓXIMAS TAREFAS (05/12/2026):**
        1. **Finalizar Depto 07 (`/admin/marketing`):** Validar visualmente os moldes limpos lisos (`tshirt_front_white.jpg` e `tshirt_back_white.jpg`), testar o fluxo completo até o **Passo 8 (Galeria / Grade + Lookbook)**, criar o card separado de **Submeter à Votação** (se desejado) e ajustar pequenos detalhes de diagramação na tabela de Certificados Ancorados do `Depto 01 · Jurídico`.
        2. **Faxina & Alinhamento do Depto 08 · Atelier (`/admin/atelier`):** Limpar e calibrar o papel exato do Depto 08 em harmonia com o novo Depto 07.
        3. **Continuar Faxina Desktop** nos demais departamentos (`03 · Arquitetura & TI`, `04 · Produção` com Laudo Real Dimona + envio `POST /api/v2/order`, `05 · SAC`, `06 · Mkt de Vendas`, Chat/Sala de Reuniões) ➔ depois **Operação Mobile** e validação E2E final.

---

## 1.0-AAAAAAAAA. Histórico da Sessão Anterior (03/12/2026)

*   **🧹 ETAPA 2 DA FAXINA DESKTOP — HOME (`/admin`), HEADER ZERO-PULO, DIRETORIA (`/admin/diretoria`), JURÍDICO (`/admin/juridico`) & FINANCEIRO (`/admin/financeiro`) ✅:**
    *   **Header Fixo & Harmonia em 3 Níveis ([`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx), [`admin-cockpit.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/admin-cockpit.module.css) & [`BoardroomPopup.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/BoardroomPopup.tsx)):**
        *   Logo AVA + **`Conectados`** fixos à esquerda (`justify-content: flex-start`), **`Vitrine` + `Sair`** fixos à direita (`margin-left: auto`) — zero pulo horizontal entre telas.
        *   Ordem dos 4 sócios padronizada pelos departamentos (**Flávio · Armando · Gustavo · Tripoint**) em `Conectados`, vídeos da Sala de Reuniões, Painel de Votação e Pautas Arquivadas.
        *   Botões **`Agentes`**, **`Sala de Reuniões | Nova Votação`** e **`Arquivados`** visíveis **somente na Diretoria**, sem ícones e no padrão visual de 3 níveis (`.headerTrayGroup` + `.headerTrayBtn`).
        *   Botão `🔑 Senha` removido do topo e movido para dentro da Sala de Reuniões como **`🔑 Convidar`**.
        *   **Tipografia dos Títulos:** Todos os títulos principais (`.moduleTitle`, `.sectionHeading`, `.cardHeading`, `.cardHeadingNoBorder`) calibrados para **Title Case natural sem negrito** (`font-weight: 400; text-transform: none;`).
    *   **Home (`/admin`) & Cofre `Arquivados` ([`AdminCockpitClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminCockpitClient.tsx) & [`DepartmentInboxTray.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/DepartmentInboxTray.tsx)):**
        *   Removidos os 2 badges de Amostras/Pedidos ao lado de `Departamentos Operacionais`; criadas as pastas **`📋 Pautas`** e **`🧪 Amostras`** dentro de `Arquivados` (integrando o lote Dimona `#755-460-927`, pedidos de clientes e pautas encerradas).
    *   **Diretoria (`/admin/diretoria` — [`diretoria/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/diretoria/page.tsx), [`workflowState.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/workflowState.ts) & [`/api/admin/workflow`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/workflow/route.ts)):**
        *   Excluídos o card cabeçalho `DIRETORIA` e os Cards 4 e 5 (`Sistema Central de Arquivamento` e `Conselho Societário`).
        *   Reduzida para **3 Cards horizontais minimalistas** (fechados exibem apenas **Título + Flecha `▾`/`▴`**): **`Fila de Decisões - Votação`**, **`Esteira de Criação & Produção`** e **`Análise de Dados`**.
        *   **Nova Governança Assíncrona em Texto (`Nova Votação`):** Voto livre em texto pelos 4 sócios com **3 travas silenciosas** (identidade validada em `getServerSession`, imutabilidade pós-voto `409 Conflict` e carimbo criptográfico `SHA-256` + data/hora), **Voto Supletivo (3/4 presentes)** pela Cláusula de Continuidade, alerta ao acumular 5 pautas abertas e rotação automática da 6ª pauta concluída mais antiga para **`Arquivados > Pautas`**. Pré-carregadas 2 pautas de simulação.
    *   **Depto 01 · Jurídico (`/admin/juridico` — [`juridico/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/juridico/page.tsx), [`src/lib/opentimestamps.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/opentimestamps.ts), [`/api/juridico/blockchain`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/juridico/blockchain/route.ts), [`/api/dr-lex/chat`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/dr-lex/chat/route.ts) & [`/api/juridico/empresa`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/juridico/empresa/route.ts)):**
        *   Limpo em **3 Cards horizontais** (`Registro Blockchain`, `Dr. Lex` e `Documentos da Empresa`).
        *   **Registro Blockchain 100% Real (OpenTimestamps Bitcoin · R$ 0,00):** Ancora qualquer arquivo (`.webp`, `.png`, `.svg`, `.pdf`, `.json`, texto ou colar imagem `Ctrl+V`) nos calendários públicos Bitcoin, salva o **par probatório completo (`Original bit-a-bit` + `.ots`)** no banco/cofre com download de ambos e link para `opentimestamps.org`.
        *   **Dr. Lex 100% Real (`gemini-3-flash-preview` + fallback `gemini-2.5-flash`):** Botão **`Conectar` / `Desconectar`** sob demanda (0 consumo ocioso), histórico multi-turnos, anexo de contratos e **Base de Conhecimento Contábil** integrada. [`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh) atualizado para injetar `GEMINI_API_KEY`, `MAGNIFIC_API_KEY` e `DIMONA_API_KEY` do `.env` local na VPS via SSH sem expor no GitHub.
        *   **Documentos da Empresa:** 27 campos cadastrais (CNPJ, IE, CNAEs, Endereço, Sócio Admin, Dados Bancários PJ, e-CNPJ A1, INPI) com botão `Copiar` 1-clique e persistência no PostgreSQL.
    *   **Depto 02 · Financeiro (`/admin/financeiro` — [`financeiro/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/financeiro/page.tsx) & [`/api/financeiro/custo-operacional`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/financeiro/custo-operacional/route.ts)):**
        *   Limpo em **3 Cards horizontais minimalistas**: **`Matriz: Custo Operacional`**, **`Agenda de Pagamentos & Alertas`** e **`Precificação & DRE Real`**.
        *   Matriz em 100% largura horizontal com coluna `Fornecedor`, hub único **`Google Gemini (Chave Única)`**, Contabo atualizada com recibo real (**US$ 11,40/mês ≈ R$ 68,40 · VPS + Backup · Dia 14**) — **Custo Operacional Mensal Total: R$ 356,99/mês** (~R$ 11,90/dia).
    *   **Auditoria Dimona Dropsimples:** Confirmada tabela oficial B2B de lojista (**Estonada Prime R$ 55,00 / 1 estampa · R$ 73,00 / Frente+Costas**) e confirmação de **Etiqueta Personalizada AVA na gola** (ou envio *white-label* sem etiqueta Dimona) para a linha Estonada no Dropsimples.
    *   **Validação Técnica:** `npx tsc --noEmit` validado com **0 erros TypeScript (`Exit code 0`)**.
    *   **🎯 PRÓXIMAS TAREFAS:**
        1. Continuar a **Faxina Desktop** nos demais departamentos (`03 · Arquitetura & TI`, `04 · Produção`, `05 · SAC`, `06 · Mkt de Vendas`, `07 · Mkt de Produto`, `08 · Atelier` e faxina interna do Chat/Sala de Reuniões incluindo 5ª janela WebRTC p/ Convidado).
        2. Registrar no `Depto 04 · Produção` o **Laudo Real das Amostras Dimona** (Camisa Estonada aprovada + Etiqueta AVA, Bonés reprovados, trava Silk HD vs. DTF emborrachado).
        3. Após Desktop 100% limpo ➔ **Operação Mobile** (Sala de Reuniões, Admin e Vitrine `/` 9:16) e validação E2E final em `https://avasemlimites.com.br`.

---

## 1.0-AAAAAAAA. Histórico da Sessão Anterior (01/12/2026 · Tarde/Noite)

*   **🏛️ MARCOS HISTÓRICOS DA REUNIÃO SOCIETÁRIA (01/12/2026 — ARMANDO, TRIPOINT & FLÁVIO):**
    *   **Sociedade Formalizada 4/4:** Acertada explicitamente a sociedade entre os 4 sócios (Armando, Flávio, Gustavo e Tripoint).
    *   **Divisão dos 8 Departamentos Homologada:** Aprovada a proposta de 2 departamentos por sócio exatamente como arquitetado no sistema.
    *   **Laudo Físico Real das 6 Amostras da Dimona (`#755-460-927`):**
        *   **✅ Camisa Estonada Dimona:** Aprovada com entusiasmo pelos sócios; ótima variação de cores e tamanhos ➔ definida como **base oficial para criar a linha de camisas da coleção**.
        *   **❌ Bonés:** Reprovados (descartados da coleção inicial).
        *   **⚠️ Estampa (DTF Emborrachado vs. Silk HD Toque Zero):** As 2 camisas do *Cubista* vieram com película emborrachada (aspecto DTF) — rejeitadas no toque; já a estampa da *Coruja* ficou com acabamento de silk tradicional (toque aprovado), embora em malha de qualidade inferior. **Combinação alvo:** Malha Estonada/Prime + técnica Silk HD sem película emborrachada.

*   **🧭 PLANEJAMENTO FECHADO: COMPARATIVO ANTARES × AVA, PASSAGEM DE BASTÃO POR ARTEFATOS & ESTEIRA DE VÍDEO/MÍDIA (`docs/PLANO_ARQUITETURA_AGENTICA_E_ESTEIRA_MIDIA.md`) ✅:**
    *   Documentado em [`docs/PLANO_ARQUITETURA_AGENTICA_E_ESTEIRA_MIDIA.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/PLANO_ARQUITETURA_AGENTICA_E_ESTEIRA_MIDIA.md) o plano em 3 fases (Contratos Executáveis por Artefatos + Auditoria `Sentinel Security` + MDV Audiovisual 6 Chaves + Esteira Programática 9:16 + Loop Fechado do Relatório #2), **congelado para execução pós-estabilização** para não atrasar a inauguração.

*   **🌐 DOMÍNIO OFICIAL `https://avasemlimites.com.br` 100% NO AR COM HTTPS (GoDaddy ➔ VPS Contabo `31.220.102.2`) ✅:**
    *   DNS migrado no GoDaddy (`A @ ➔ 31.220.102.2`, `CNAME www ➔ avasemlimites.com.br`, preservando 100% dos registros `MX`/`TXT`/`SRV` de e-mail corporativo).
    *   Criado `/etc/nginx/sites-available/avasemlimites` (proxy para `127.0.0.1:3000`, `50M`) e emitido certificado HTTPS Let's Encrypt via Certbot (`https://avasemlimites.com.br` e `https://www.avasemlimites.com.br` ativos e validados no navegador). O domínio provisório `ava-vitoria.com.br` foi aposentado.

*   **🚨 PRIORIDADE ZERO (ZERO FEATURES NOVAS ANTES DE VALIDAR E LIMPAR O EXISTENTE):**
    1. **✅ VALIDADO EM PRODUÇÃO — Motor de Vídeo & Áudio 100% Nativo WebRTC AVA (`https://avasemlimites.com.br/admin`):**
       * Testado ao vivo pelo Genera (Armando no notebook + Tripoint no celular simultaneamente) com **`🟢 Sala Nativa (2 online)`**, vídeo e voz funcionando 100% dentro dos 4 quadros nativos da AVA (sem Google Meet e sem Jitsi).
       * Arquivos: [`docs/CHAT/PLANO_WEBRTC_NATIVO_AVA.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/CHAT/PLANO_WEBRTC_NATIVO_AVA.md), [`/api/admin/boardroom/rtc`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/boardroom/rtc/route.ts), [`useBoardroomWebRTC.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/useBoardroomWebRTC.ts), [`BoardroomPopup.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/BoardroomPopup.tsx), [`boardroom.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/boardroom.module.css) e [`scripts/deploy.sh`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh).
    2. **✅ CONCLUÍDA ETAPA 1 DA FAXINA DESKTOP (01/12/2026 · Noite):**
       * **Header em 1 única linha limpa ([`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx) + [`admin-cockpit.module.css`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/admin-cockpit.module.css)):** Removida a fração `(1/4)` de `Conectados:`, removido `(Você)` de `Armando`, espaçamentos calibrados (`flex-wrap: nowrap`) sem quebrar abaixo da Logo.
       * **Cofre Único `🗄️ Arquivados` com 6 Pastas ([`DepartmentInboxTray.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/DepartmentInboxTray.tsx), [`BoardroomPopup.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/BoardroomPopup.tsx) & [`/api/admin/boardroom/messages`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/admin/boardroom/messages/route.ts)):** Card 3 fixo removido 100%; botão **`🗄️ Arquivados`** posicionado no Header com 6 pastas (`📦 Pedidos`, `🧾 NF-e`, `💸 Recibos`, `🎨 Artes`, `⚖️ Jurídico`, `📁 Geral`), classificação automática + seletor `📁 Arquivar em:` na Sala de Reuniões, zero duplicação física de arquivos.
       * **Home (`/admin`) Enxuta ([`AdminCockpitClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminCockpitClient.tsx)):** Removido card redundante (`Arquivo Central` / `Zerar Teste`), título simplificado para **`Departamentos Operacionais`**, exibindo exclusivamente os 8 departamentos (2 por sócio).
       * **Diretoria (`/admin/diretoria` — [`diretoria/page.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/diretoria/page.tsx)):** Recebeu em Accordions a **`🗳️ Fila de Decisões & Urna 4/4`** e a **`🧭 Bússola Viva do Fluxo`**, título limpo para `🏛️ Diretoria` e botão duplicado removido.
    3. **🎯 PRÓXIMAS TAREFAS PARA AMANHÃ (02/12/2026):**
       * Continuar a **Faxina Desktop** nos demais departamentos (corrigir telas com Header/Menu quebrados, botões repetidos, textos/nomes pomposos) e refinar as descrições dos **8 Departamentos** na Home como espelho claro do Contrato Social.
       * Registrar no sistema o **Laudo Real das Amostras Dimona** (Camisa Estonada aprovada, Bonés reprovados, trava Silk HD vs. DTF emborrachado).
       * Após Desktop 100% limpo ➔ executar **Operação Mobile** (Sala de Reuniões, Admin e Vitrine `/` 9:16) e validação E2E final em `https://avasemlimites.com.br`.

---

## 1.0-AAAAAAA. Histórico da Sessão Anterior (29/11/2026 · Tarde/Início da Noite)

*   **🏛️ EVOLUÇÃO DA SALA DE REUNIÕES & COMPARTILHAMENTOS (`AVA BOARDROOM`): SENSOR DE ÁUDIO EM TEMPO REAL (VU METER), MODO CINEMA 100% NO COMPARTILHAMENTO DE TELA & ROTEAMENTO INTERDEPARTAMENTAL `DE ➔ PARA` COM CAIXA DE ENTRADA NOS 8 DEPARTAMENTOS (`src/app/admin/BoardroomPopup.tsx`, `src/app/admin/DepartmentInboxTray.tsx`, `src/app/admin/boardroom.module.css` & `/api/admin/boardroom/messages`) ✅:**
    *   **1. Sensor Visual de Áudio em Tempo Real (VU Meter via `Web Audio API / AnalyserNode`):**
        *   Funciona automaticamente ao abrir a aba `📹 Vídeo (4)`, mesmo com a câmera desligada, abrindo uma sonda dedicada no microfone (`micOnlyStreamRef`).
        *   Exibe no rodapé do card do sócio logado o badge **`● MIC PRONTO / VOZ (XX%) / MIC MUDO`** com barra gráfica animada verde/âmbar, borda verde esmeralda pulsante (`#10B981`) ao detectar voz (`micLevel > 8%`) e 4 barras de equalizador dentro do botão **`🎙️ Mic ON`**.
        *   **Desacoplamento de Streams Áudio vs. Vídeo:** `toggleRealCamera` agora requisita estritamente `{ video: true, audio: false }` para nunca conflitar com o stream de áudio ativo no Google Chrome.
    *   **2. Modo Cinema 100% Tela Compartilhada (`.screenShareFullOverlay` + Seletor de Abas do Chrome):**
        *   Corrigida a injeção reativa do `screenStreamRef.current` no `<video ref={screenVideoRef} />` via `useEffect` e configurado `getDisplayMedia` com `displaySurface: 'browser'` e `selfBrowserSurface: 'include'` (exibindo todas as abas abertas individualmente no Google Chrome).
        *   Quando uma tela/aba está sendo compartilhada, a apresentação assume **100% da janela (`100vw × 100vh`, `top: 0`, `left: 0` + `requestFullscreen()`)**, ocultando temporariamente os 4 quadros de câmera, o chat e o rodapé para eliminar qualquer achatamento vertical, mantendo apenas uma barra superior de `44px` com o sensor de microfone e o botão vermelho **`⬅ Voltar / Encerrar Compartilhamento`**.
        *   Adicionados `disablePictureInPicture`, `controlsList="nodownload nofullscreen noremoteplayback"` e `pointer-events: none` nas tags `<video>` para impedir que extensões externas do Chrome (ex.: *Video Screenshot*) sobreponham ícones sobre os controles da Sala.
    *   **3. Roteamento Operacional de Documentos `📤 DE (Remetente · Depto Origem)` ➔ `📥 PARA (Destinatário · Depto Destino 01 a 08)` & Caixa de Entrada nos Departamentos (`DepartmentInboxTray.tsx`):**
        *   Como a Sala de Reuniões é o **Hub Oficial de Uploads de Documentos e Matrizes da Plataforma** (mesmo quando aberta sem convocar reunião), o Composer agora possui duas faixas de roteamento:
            *   **`📤 DE (Remetente · Depto):`** O sócio logado escolhe por qual dos seus 2 departamentos está assinando o envio (ex.: `Tripoint · 08 Atelier` ou `Armando · 04 Produção`) + `☑️ Arquivar cópia no meu Depto`.
            *   **`📥 PARA (Destinatário · Depto):`** Botões explícitos de **Sócio + Departamento** (`🏛️ TODOS (01 a 08)`, `Flávio · 01 Jurídico`, `Flávio · 02 Financeiro`, `Armando · 03 Arq & TI`, `Armando · 04 Produção`, `Gustavo · 05 SAC`, `Gustavo · 06 Mkt Vendas`, `Tripoint · 07 Mkt Produto`, `Tripoint · 08 Atelier` + Convidados Nível 2), todos 100% clicáveis.
        *   **Caixa de Entrada Operacional Automática ([`src/app/admin/DepartmentInboxTray.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/DepartmentInboxTray.tsx) acoplada ao [`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx)):** Quando um arquivo é enviado para um departamento (ex.: Tripoint envia matrizes 300 DPI do `08 · Atelier` para `Armando · 04 Produção`), o departamento de destino exibe automaticamente no topo um Accordion **`📥 N ARQUIVO(S) RECEBIDO(S) · CAIXA DE ENTRADA OPERACIONAL`** com tabela completa (`Data/Hora`, `📤 DE`, `📥 PARA`, `Assunto / Descrição`, `Arquivo`) e botões **`[ ⬇ Baixar / Abrir ]`** e **`[ 💬 Ver na Sala ]`**.
    *   **4. Blindagem de Áudio e WhatsApp Desktop no Notebook Dell Latitude E6440 (Ubuntu Linux):**
        *   Desativada a placa HDMI ociosa em modo `pro-audio` (`alsa_card.pci-0000_00_03.0=off`) que criava 3 dispositivos fantasmas, calibrada a saída P2 lateral (`Headphone 100%`, `Master 45%`) para caixas amplificadas/fone e travada a captura no microfone interno da tela (`Internal Mic`, `numid=7 = 0`) com script persistente de boot (`/home/artz/.local/bin/dell-e6440-audio-restore.sh`).
        *   Substituído o pacote Snap sem permissão de áudio (`whatsapp-linux-app`) pelo lançador nativo Chrome App Mode (`/home/artz/.local/share/applications/whatsapp-official.desktop`) fixado na Dock do Ubuntu.
    *   **Validação Técnica:** `npx tsc --noEmit` validado com **0 erros TypeScript**.

---

## 1.0-AAAAAA. Histórico da Sessão Anterior (28–29/11/2026 · Noite/Madrugada)

*   **🖥️ CALIBRAÇÃO ESTÉTICA DEFINITIVA DO PAINEL ADMIN — 100% LARGURA HORIZONTAL, FUNDO PRATA `#B8B8C2` COM HALFTONE PRETO, TIPOGRAFIA & BOTÕES SELECIONADOS EM VERMELHO TRANSLÚCIDO (`src/app/admin/admin-cockpit.module.css` & módulos irmãos) ✅:**
    *   **Containers 100% Edge-to-Edge (`--admin-side-padding: 0px` & `--admin-radius-container: 0px`):** Todos os containers Nível 2 preenchem 100% da largura horizontal do monitor de ponta a ponta, mantendo o espaçamento vertical unificado `--admin-container-gap: 24px`.
    *   **Fundo Root Nível 1 Prata Médio com Halftone Preto Experimental:** `--admin-bg-color: #B8B8C2` com `--admin-bg-halftone: radial-gradient(rgba(0, 0, 0, 0.42) 0.85px, transparent 0.85px)` em malha `3px × 3px`.
    *   **Hierarquia Tipográfica (`text-transform: uppercase` Exclusivo para Títulos):** Removida a caixa alta forçada de todos os menus, botões, abas, badges, labels e cabeçalhos de tabela; textos de interface agora usam Title Case natural (`🤖 Agentes`, `💬 Sala de Reuniões`, `Conectados`, etc.), reservando `UPPERCASE` estritamente para os títulos principais.
    *   **Botão Selecionado / Ativo em Vidro Vermelho Translúcido (Mesma Transparência do Antigo Preto):**
        *   `--admin-btn-active-bg: rgba(220, 38, 38, 0.14);`
        *   `--admin-btn-active-hover-bg: rgba(220, 38, 38, 0.22);`
        *   `--admin-btn-active-text: #991B1B;`
        *   `--admin-btn-active-border: 1px solid rgba(220, 38, 38, 0.55);`
        *   `--admin-btn-active-blur: blur(12px);`
        *   Aplicado automaticamente a todos os botões ativos do cabeçalho, barra de 8 departamentos, abas selecionadas e botões primários.

*   **📐 OS 5 PILARES FUNDADORES DA COLEÇÃO NO `DEPTO 07 · MARKETING DE PRODUTO` (`/admin/marketing` & `src/lib/workflowState.ts`) — CATÁLOGO & TABELA DE PREÇOS OFICIAL DIMONA API v2 (975 SKUs) ✅:**
    *   **Evolução de 4 para 5 Pilares Fundadores:**
        1. *Um Nome* (`Coleção Nova Era — Peça Única`)
        2. *Um Tema - Uma Tendência* (`Reload OP ART - anos 60`)
        3. *Uma Estética* (`Uso de Preto & Branco - Criação de Ilusão de Ótica`)
        4. *Uma Mensagem Clara e Bem Definida* (`O Futuro contém o Passado!`)
        5. **Novo 5º Pilar — Dimensionamento do Mix da Coleção (Catálogo Oficial Dimona API v2 · 35 Modelos / 975 SKUs · Default `0`):**
    *   **6 Categorias em Sub-Accordions Retráteis (Inicialmente Recolhidas):**
        *   Organizadas nos 6 grupos oficiais da Dimona (*1. Camisetas & Oversized*, *2. Linha Feminina Baby Long & Cropped*, *3. Regatas & Linha Sport UV*, *4. Moletons & Casacos Prime Unissex*, *5. Bonés Prime & Americano*, *6. Infantil, Pet & Acessórios Lifestyle*).
        *   Todas as 35 caixinhas iniciam em `0 (zero)`, alinhadas horizontalmente na base do card (`.dimonaInputCard` + `.dimonaCardBottomGroup`).
    *   **Preço Oficial Dimona API v2 & Ficha Técnica Abaixo de Cada Caixa de Quantidade (`.dimonaPriceFooter`):**
        *   Extraídos 100% dos preços e especificações reais do [`Catalogo_Oficial_Dropsimples_Dimona.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/DIMONA/Catalogo_Oficial_Dropsimples_Dimona.pdf) e da planilha de 975 SKUs: exibe **`💰 1 Estampa: R$ XX,XX`** e **`Frente+Costas: R$ YY,YY`** (+R$ 18,00 estampa adicional), composição/gramatura da malha, técnica (`Silk HD` ou `DTF`), quantidade de cores, grade de tamanhos (incluindo XGG e G1-G4) e total de SKUs.
        *   Ao digitar uma quantidade `> 0`, calcula instantaneamente o custo do lote (`✓ Lote (N un.): R$ ...`) no card, no cabeçalho da categoria e no totalizador geral do Pilar 5.
    *   **Salvamento Direto no Banco de Dados Sem Votação Obrigatória:**
        *   Criado o botão primário **`💾 Salvar 5 Pilares no BD (Sem Submeter à Votação)`** (`SAVE_COLLECTION_CHARTER_DRAFT`), permitindo testar e enviar imediatamente os 5 Pilares para o Atelier (`🎨 Testar Tema no Atelier (Depto 08) ➔`) com aviso de governança não-bloqueante caso a votação 4/4 ainda não tenha sido realizada.

*   **🎨 ESTÚDIO AUTORAL DINÂMICO, ISOLAMENTO ANTI-REA, CHAVE `👤 SUJEITO HUMANO (SIM/NÃO)` & PROCESSAMENTO MATRICIAL EM LOTE NO `DEPTO 08 · ATELIER CRIATIVO` (`/admin/atelier`, `/api/atelier/magnific`, `/api/artworks` & `src/lib/artworks.ts`) ✅:**
    *   **Expurgo Definitivo das Artes Estáticas de Teste (`AVA-TEST-001` Bailarina de Jazz, `ART-CUBISTA-01`, `ART-CORUJA-02`, `ART-ALTINHA-03`):** Removido o auto-seed legado em `/api/artworks` e adicionada limpeza automática no `GET /api/artworks` + endpoint `DELETE /api/artworks?all=true`.
    *   **Conexão Dinâmica `Depto 07` ➔ `Depto 08` & Seleção/Decomposição Matricial em Lote (`Promise.all`):**
        *   O cabeçalho e as novas matrizes do `/admin/atelier` puxam dinamicamente o Nome, Tema, Estética, Mensagem e os **Lotes do Mix Dimona** salvos no `Depto 07`.
        *   O criador pode clicar num lote do mix (ex.: `4× Dimona Prime T-Shirt`), selecionar múltiplas imagens na busca da Freepik/Magnific (`🎯 Selecionar p/ Lote`) e clicar em **`⚡ Decompor Lote em Paralelo`** para criar e abrir todas as matrizes simultaneamente.
    *   **Isolamento Anti-REA de Direitos Autorais & Correção da Imagem Gerada em Produção (`base64 dataUrl`):**
        *   A URL, ID e autor da imagem de referência da Freepik são descartados em memória RAM após a leitura; `preview_image_url` nasce vazio (`''`) e só é preenchido pela arte inédita gerada pela AVA.
        *   Corrigido o `404` de arquivos estáticos pós-build do Next.js em produção: `task_status` em [`src/app/api/atelier/magnific/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/atelier/magnific/route.ts) agora salva o backup em `public/imagens/projetos/Testes/` e retorna `data:image/...;base64,...` (`savedLocalUrl`), garantindo exibição imediata no Palco da Obra Gerada, Lightbox, Jurídico e Vitrine.
    *   **Controle Humano Soberano: `👤 Sujeito Humano na Imagem: [ SIM | NÃO ]` + Chaves Individuais `[ 🟢 Ligada | ⚪ Desligada ]`:**
        *   Quando marcado **`NÃO (Op-Art / Geometria / Texto)`**, as chaves anatômicas humanas (`#10` a `#13`) são desligadas automaticamente do Prompt to Image e o motor injeta diretriz estrita `Strictly abstract geometric / optical / graphic artwork. ZERO human figures...`, evitando qualquer contaminação de silhuetas humanas em artes geométricas.
        *   Cada uma das 26 chaves possui também seu botão individual **`🟢 Ligada no Prompt` / `⚪ Desligada`** no comparativo lado a lado (`📖 JSON de Leitura` à esquerda × `✏️ JSON de Escrita` à direita), além da caixa **`⚡ Prompt to Image Compilado (100% Editável)`** e da auditoria do **Agente Curador de Matrizes 300 DPI**.
    *   **PDF Oficial Atualizado (`Star-Ink` ➔ `AVA Sem Limites`):** Regenerados [`public/PDF/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/PDF/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf) e [`docs/atelier/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/atelier/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf) com 100% da identidade **AVA Sem Limites** e as 26 chaves documentadas para apresentação ao Tripoint.

*   **🎯 PRÓXIMA TAREFA IMEDIATA (PARA A PRÓXIMA SESSÃO):**
    1. **Economia de Cota:** Na abertura da próxima conversa, ler **apenas o `docs/SESSION_HANDOVER.md`**.
    2. **Ensaio Final E2E para a Reunião de Segunda-Feira com o Tripoint:**
       * Testar o fluxo completo com os 5 Pilares + Preços Dimona no `Depto 07` (`/admin/marketing`) ➔ Decomposição e Geração Op-Art em lote no `Depto 08` (`/admin/atelier`) ➔ Registro Blockchain no `Depto 01` (`/admin/juridico`) ➔ Precificação no `Depto 02` (`/admin/financeiro`) ➔ Publicação da Vitrine no `Depto 07` (`/`).

---

## 1.0-AAAAA. Histórico da Sessão Anterior (26–27/11/2026 · Noite/Madrugada)

---

## 1.0-AAAA. Histórico da Sessão Anterior (26/11/2026 · Tarde/Início da Noite)

*   **🍎 CALIBRAÇÃO ESTÉTICA DEFINITIVA DO PAINEL ADMIN ("APPLE PRO STUDIO & TELA DE PINTURA PRETA HALFTONE 3PX") (`src/app/admin/admin-cockpit.module.css` & módulos irmãos) ✅:**
    *   **Nível 1 (Fundo Root — Tela de Pintura a Óleo Preta com Retícula Halftone `3px × 3px`):**
        *   `--admin-bg-color: #101012` com `--admin-bg-halftone: radial-gradient(rgba(255, 255, 255, 0.28) 0.85px, transparent 0.85px)` em malha `3px × 3px`, aplicado exclusivamente no fundo da página (sem invadir os cards).
        *   **Espaçamento Vertical Unificado e Ampliado (`--admin-container-gap: 24px`):** Todos os cards containers em `/admin`, `/admin/diretoria`, `/admin/agentes`, nos 8 Departamentos e telas auxiliares (`assinaturas`, `grid-manager`, `media`, `stock`, `design-system`) agora respiram com a mesma distância vertical exata controlada por 1 único token.
    *   **Nível 2 (Bandejas Containers — Alumínio Anodizado Prata com Chanfro Sutil `4px`):**
        *   `--admin-surface-container: linear-gradient(180deg, #ECECF0 0%, #D6D6DE 100%)`, `--admin-radius-container: 4px` e luz especular de topo (`inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 10px 28px rgba(0, 0, 0, 0.28)`).
        *   Garante 100% de legibilidade para a Logo Preta e para todos os títulos e subtítulos em `#1D1D1F` / `#3A3A3C` em qualquer ponto do container.
    *   **Nível 3 & 4 (Cards Internos e Botões em Porcelana Acetinada `#F5F5F8` + Transparência Ativa `:hover`):**
        *   Eliminado o branco puro ofuscante (`#FFFFFF`), adotando Porcelana Acetinada (`#F5F5F8`) com chanfro sutil de `3px` (`--admin-radius-card: 3px`, `--admin-btn-radius: 3px`) e brilho especular superior (`inset 0 1px 0 #FFFFFF`).
        *   Todos os botões ativos e primários (`🏛️ DIRETORIA`, `🗄️ ARQUIVO CENTRAL`, `+ PROPOR COLEÇÃO`, abas selecionadas) utilizam a transparência translúcida padronizada do estado `:hover` (`rgba(0, 0, 0, 0.14)` com texto `#000000` e borda escura).

*   **🪗 SISTEMA UNIFICADO DE ACCORDIONS & LIMPEZA DA DIRETORIA EXECUTIVA (`src/app/admin/diretoria/page.tsx` & `admin-cockpit.module.css`) ✅:**
    *   **Classes Globais de Accordion Criadas no `admin-cockpit.module.css`:** `.accordionHeaderBar`, `.accordionTitleGroup`, `.accordionRightGroup`, `.accordionToggleBtn`, `.accordionToggleBtnOpen`, `.accordionBody`, `.subAccordionBox`, `.subAccordionHeader` e `.subAccordionContent` — prontas para enxugar tabelas e seções longas em todos os departamentos com 1 único padrão.
    *   **Remoção da Telemetria Redundante na Diretoria (`/admin/diretoria`):** Eliminado o card final de Telemetria dos Agentes da página da Diretoria, pois os Agentes já possuem sua página própria e completa em `/admin/agentes` (botão `🤖 AGENTES` no topo).
    *   **3 Grandes Seções da Diretoria Convertidas em Accordions:**
        1. `⚡ 1. Motor de Inteligência da Diretoria: 2 Relatórios Automáticos (Flávio & Gustavo)` (com badges de resumo no cabeçalho).
        2. `🗄️ 2. Sistema Central de Arquivamento de Pedidos (Clientes vs. Amostras)` (nascendo recolhido, com atalhos diretos para as pastas no cabeçalho + **Sub-Accordion dedicado para a Tabela das 6 Peças Homologadas da Dimona `#755-460-927`**).
        3. `🏛️ 3. Conselho Societário (4 Sócios · 2 Deptos cada) & Espelho do Fluxo Geral (PDF Oficial)` (nascendo recolhido).

*   **🎯 PRÓXIMA TAREFA IMEDIATA (CONTINUAR EXATAMENTE DAQUI AO VOLTAR DO LANCHE):**
    1. **Importante para economia de cota (Fast Tier):** Na abertura da próxima conversa, ler **apenas o `docs/SESSION_HANDOVER.md`** (sem ler os outros 17 arquivos de `docs/` a menos que necessário).
    2. **Formatação em Accordions & Fluxo Tecno-Criativo `Depto 07 (Marketing de Produto)` ➔ `Depto 08 (Atelier Criativo)`:**
       * Continuar a varredura de formatação (Accordions para enxugar altura vertical) a partir do **`Depto 07 · Marketing de Produto` (`/admin/marketing`)**, onde está a **`FASE 0 (Ponto de Partida): Carta Conceitual da Coleção — Os 4 Pilares Fundadores`** (*1. Nome, 2. Tema/Tendência, 3. Estética, 4. Mensagem A·V·A* aprovados por toda a Diretoria 4/4).
       * **Conexão com o Início do Trabalho no `Depto 08 · Atelier Criativo` (`/admin/atelier`):** Uma vez aprovadas as definições iniciais da Coleção pela Diretoria (4/4), o ponto de partida de todo o processo tecno-criativo no Atelier é a **entrada/análise de uma Imagem de Referência** para ser decomposta em suas **propriedades mapeadas no JSON** (Decomposição Visual ➔ Desvinculação Autoral ➔ Geração do JSON de Escrita e Prompt to Image da nova obra da coleção), aproveitando também para organizar as tabelas/listas extensas do Atelier em **Accordions**.

---

## 1.0-AAA. Histórico da Sessão Anterior (25–26/11/2026 · Noite/Madrugada)

*   **🧭 O ESPELHO DO FLUXO GERAL DE PROCESSOS (360°), LIMPEZA DE DADOS FICTÍCIOS ("TABULA RASA") & ROTEIRO E2E DA PEÇA ÚNICA PELOS 8 DEPARTAMENTOS (`/api/admin/workflow`, `src/lib/workflowState.ts`, `docs/REUNIAO/05_ESPELHO_FLUXO_GERAL_DE_PROCESSOS.pdf` & `Vale_uma_NFe_AVA.pdf`) ✅:**
    *   **1. Levantamento Completo das Atribuições dos 4 Sócios × 8 Departamentos (Base para o Contrato Social MEI ➔ LTDA):**
        *   **Flávio (`01 · Jurídico & Compliance` + `02 · Financeiro, Fiscal & ERP`):** Transição MEI ➔ LTDA, INPI, Registro Blockchain (`.ots` OpenTimestamps Bitcoin) do JSON de 26 Chaves vindo do Atelier, Conta PJ, Bling ERP v3 (`NCM 6109.10.00 × cClassTrib` — LC 214/2025), emissão do PDF `"Vale uma NF-e"` na Sala de Reuniões, interlocução com o Contador (`Convidado Nível 2`), Unit Economics (DRE) e ressarcimentos pré-operacionais.
        *   **Armando / *Genera* (`03 · Arquitetura & TI` + `04 · Produção & Fornecedores`):** Arquitetura Next.js 16 / PostgreSQL ACID, VPS Contabo (`31.220.102.2`), 23 Agentes de IA, Hub Multi-Supplier PoD (Dimona, Printful, Reserva INK, Parceria Fábrica King SP), Estoque Físico e condução da esteira fabril até a fronteira **`4. Pronto na Doca / Aguardando Coleta`**.
        *   **Gustavo (`05 · SAC` + `06 · Marketing de Vendas`):** Torre Logística Pós-Coleta (`COLETADO` ➔ Entrega Final via GraphQL J&T/Intelipost), Concierge IA 24/7 + Cláusula de Terceirização BPO ao atingir 5 atendimentos humanos/dia (`Senha Convidado Nível 1`), Ciclo PDCA de Tráfego Pago (ROAS) guiado pelo Relatório da Diretoria (*Mais Vendido / Mais Encomendado / Menos Vendido*) e 10 Canais de Venda.
        *   **Tripoint (`07 · Marketing de Produto` + `08 · Atelier Criativo & Mídias`):** Ponto de Partida (Fase 0 — Os 4 Pilares da Coleção: *1. Nome, 2. Tema/Tendência, 3. Estética, 4. Mensagem A·V·A*), Visual Merchandising da Vitrine Canônica (Grid 3x3 9:16), Trios 3x3 Instagram, campanha `"EU TENHO CUPOM!"`, Matriz Canônica MDV 26 Chaves e Matrizes 300 DPI.
    *   **2. Fluxograma Executivo Oficial em PDF (Lâmina A4 — Estética 4 Níveis do Painel Admin):**
        *   Gravado em [`docs/REUNIAO/05_ESPELHO_FLUXO_GERAL_DE_PROCESSOS.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/05_ESPELHO_FLUXO_GERAL_DE_PROCESSOS.pdf) e indexado em [`docs/REUNIAO/INDEX.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/INDEX.md).
    *   **3. Eliminação de 100% dos Dados Fictícios ("Tabula Rasa") & Sistema Central de Arquivamento de Pedidos na Diretoria (`/admin/diretoria`):**
        *   Removidas todas as pautas fictícias da Urna 4/4 (`AdminCockpitClient.tsx`), pautas pré-fabricadas da Sala de Reuniões (`/api/admin/boardroom/pautas`), chamados fictícios de troca do SAC (`/admin/atendimento`) e métricas fictícias de tráfego (`/admin/vendas`).
        *   **Sistema Central de Arquivamento na Diretoria Executiva ([`/admin/diretoria`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/diretoria/page.tsx)):** Separa o histórico em duas gavetas:
            *   **`🧪 Pasta: Amostras`:** O lote real das 6 amostras da Dimona (`#755-460-927` · `R$ 472,80` · `NF-e #114273`), por já ter chegado e ser esporádico, nasce **arquivado aqui** e contabilizado como Investimento P&D no Financeiro do Flávio.
            *   **`👤 Pasta: Clientes`:** Nasce limpa (`0 pedidos`), recebendo os pedidos reais de clientes assim que o SAC confirma a entrega final.
        *   **Geração Automática dos 2 Relatórios Executivos na Diretoria:** Sempre que um pedido bate no Arquivo da Diretoria, o motor gera automaticamente:
            1.  **💎 Relatório #1 (Para o Flávio · `02 · Financeiro`):** Consolidado de Receita Bruta de Clientes, Custo PoD, Simples Nacional (6%), Taxa Gateway (3,5%), Lucro Líquido Real, Despesa P&D de Amostras (`- R$ 472,80`) e vínculos com as NF-es (`#114273` e `"Vale uma NF-e"`).
            2.  **📈 Relatório #2 (Para o Gustavo · `06 · Marketing de Vendas`):** Subsídio informacional apontando o **Produto Mais Vendido**, a **Modelagem/Cor Mais Encomendada**, o **Produto Menos Vendido** e o direcionamento automático de onde escalar ou pausar verba de tráfego pago (ROAS).
    *   **4. Documento Oficial `"Vale uma NF-e"` (`Vale_uma_NFe_AVA.pdf`) & Esteira Conectada da Peça Única (Fase 0 a Fase 4):**
        *   Gerado o PDF [`public/PDF/Vale_uma_NFe_AVA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/PDF/Vale_uma_NFe_AVA.pdf) (espelhado em [`docs/REUNIAO/Vale_uma_NFe_AVA.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/Vale_uma_NFe_AVA.pdf)) como equivalente da NF-e Modelo 55 (pré-integração Bling) para anexação na Sala de Reuniões.
        *   Implantada a **Bússola Viva do Espelho do Fluxo** no `/admin` e a conexão persistente em banco PostgreSQL (`ava_unified_workflow_v1`) entre todos os departamentos:
            *   **Fase 0 (`/admin/marketing` ➔ `Urna 4/4`):** Tripoint propõe os **4 Pilares da Coleção** (*1. Nome, 2. Tema/Tendência, 3. Estética, 4. Mensagem A·V·A*) ➔ Diretoria vota 4/4 e destrava o Atelier.
            *   **Fase 1 (`/admin/atelier` ➔ `/admin/juridico`):** Tripoint aprova a Peça Única (`SHA-256`) ➔ Flávio registra o JSON de 26 Chaves na Blockchain (`.ots` OpenTimestamps Bitcoin).
            *   **Fase 2 (`/admin/financeiro` ➔ `Urna 4/4` ➔ `/admin/marketing`):** Flávio calcula o Unit Economics e envia à Urna 4/4 ➔ Preço aprovado ➔ Tripoint publica a **Peça Única repetida em todos os cards da Vitrine Oficial (`/`)**.
            *   **Fase 3 (`/admin/vendas` ➔ `/admin/financeiro` ➔ `Sala de Reuniões`):** Compra de cliente gera o Pedido Vivo `#AVA-101` ➔ Flávio anexa o **`Vale_uma_NFe_AVA.pdf`** na Sala de Reuniões (protocolado pelo Agente Porteiro) para Armando e Gustavo, liberando a Produção.
            *   **Fase 4 (`/admin/producao` ➔ `/admin/atendimento` ➔ `/admin/diretoria`):** Armando avança até `4. Pronto na Doca` e transborda `COLETADO` ao SAC ➔ Gustavo confirma a entrega final e arquiva na Diretoria (`👤 Clientes`), disparando os **2 Relatórios Automáticos (Flávio e Gustavo)**.
    *   **Validação Técnica:** `npx tsc --noEmit` validado com **0 erros TypeScript**.

---

## 1.0-AA. Histórico da Sessão Anterior (25/11/2026 · Tarde)

*   **🏛️ ARQUITETURA CSS UNIFICADA EM 4 NÍVEIS & LIMPEZA DE 758 ESTILOS INLINE NO PAINEL ADMIN (`src/app/admin/admin-cockpit.module.css`) ✅:**
    *   **Eliminação da Desorganização Herdada do Transplante (`Star-Ink` ➔ `Ava-Vitoria`):** Removidos **758 blocos `style={{ ... }}` inline** que haviam sido gerados na conversão do Tailwind da `Star-Ink`, zerando estilos inline em todos os **8 Departamentos**, `AdminCockpitClient.tsx`, `AdminHeader.tsx`, `diretoria/page.tsx`, `agentes/page.tsx`, `financeiro/assinaturas/page.tsx` e modais.
    *   **Domínio por Comando Único (Tokens CSS em 4 Níveis sob `.adminLayout`):**
        *   **Nível 1 (Fundo da Página):** `--admin-bg-page: linear-gradient(180deg, #E2E2E4 0%, #C0C0C5 100%)` (corrigido bug de `background-color: linear-gradient(...)` nos módulos irmãos).
        *   **Nível 2 (Cards Containers / Bandejas):** `--admin-surface-container: #EEEEF2` e `--admin-border-container: 1px solid #8E8E98`.
        *   **Nível 3 (Cards Internos Flutuantes):** `--admin-surface-card: #FFFFFF` (Branco Puro) e `--admin-border-card: 1px solid #8E8E98`.
        *   **Nível 4 (Botões, Abas e Inputs):** `--admin-btn-bg: #FFFFFF`, `--admin-btn-border: 1px solid #8E8E98` e vidro fumê translúcido nos botões ativos.
    *   **Refinamentos Visuais Homologados pelo Genera:**
        *   **Halftone Desativado (`src/app/globals.css`):** Desligada a camada global `body::before` que jogava micropontos escuros sobre o branco puro `#FFFFFF` dos cards.
        *   **Bordas Unificadas em Cinza Médio Metálico (`1px solid #8E8E98`):** Aplicadas tanto nos Cards Containers (Nível 2) quanto nos Cards Internos e Botões (Níveis 3 e 4).
        *   **Proporção da Logo AVA no Topo Admin:** Reduzida de `44px` para `36px` de altura (`.avaOfficialLogoImg`) para dar mais respiro à primeira faixa do cabeçalho.

*   **🔐 DECISÃO ARQUITETURAL & DE GOVERNANÇA SOCIETÁRIA: FLUXO BIPARTITE DE APROVAÇÃO DE ARTE (TRIPOINT · ATELIER) ➔ REGISTRO BLOCKCHAIN DO JSON 26 CHAVES (FLÁVIO · JURÍDICO / DR. LEX) 📋:**
    *   **Divisão Estrita de Competências entre Sócios e Departamentos:**
        1. **Etapa 1 — Aprovar Arte para Coleção (`Depto 08 · Atelier Criativo` — Titular: Tripoint / Direção Criativa: Genera):**
           * No painel `/admin/atelier`, ao aprovar uma obra para figurar na coleção/vitrine, o botão **`✅ Aprovar Arte para Coleção`** (assistido pelo agente **Curador Visual**) congela o arquivo JSON da Matriz Canônica de 26 Chaves (`{CODE}_writing_matrix26.json`) + Prompt Compilado, calcula o Hash Criptográfico definitivo **SHA-256** (`coa_hash_sha256`), muda o status para `APPROVED_PENDING_BLOCKCHAIN` e envia automaticamente para a fila do Jurídico.
        2. **Etapa 2 — Registrar JSON na Blockchain (`Depto 01 · Jurídico & Compliance` — Titular: Flávio / Agente: Dr. Lex):**
           * No painel `/admin/juridico`, uma bandeja dedicada recebe as **Artes Aprovadas Aguardando Registro Blockchain**.
           * O **Flávio** (com execução automatizada via API pelo agente **Dr. Lex**) aciona **`⛓️ Registrar JSON na Blockchain`**, ancorando o Hash SHA-256 nos calendários públicos do protocolo **OpenTimestamps (Blockchain Bitcoin — 100% on-line, custo R$ 0,00 por registro e zero mensalidade)** (com suporte preparado para Smart Contract Polygon PoS), gerando o comprovante imutável de anterioridade autoral (`.ots` / Certificado COA) e atualizando o status para **`🔒 APROVADA & REGISTRADA NA BLOCKCHAIN`** tanto no Jurídico quanto no Atelier.

---

## 1.0-A. Histórico da Sessão Anterior (24–25/11/2026 · Madrugada)

*   **🎨 GAVETA 3 TRANSPLANTADA & HOMOLOGADA: PROMPT TO IMAGE — MATRIZ CANÔNICA DE 26 CHAVES & MOTOR DE DECOMPOSIÇÃO VISUAL (MDV) (`/admin/atelier`, `/api/artworks` & `docs/atelier/`) ✅:**
    *   **Acervo Normativo & Scanner Matemático (`docs/atelier/` e `scripts/mdv_scanner.py`):**
        *   Transplantados da `Star-Ink` para a `Ava-Vitoria`: [`docs/atelier/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/atelier/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf) (espelhado em `/public/PDF/MATRIZ_24_CHAVES_ESTRUTURAIS_JSON.pdf`), [`docs/atelier/COLECAO_OP_ART_RELOAD_E_ARQUITETURA_MDV.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/atelier/COLECAO_OP_ART_RELOAD_E_ARQUITETURA_MDV.md), [`docs/atelier/ENGENHARIA_DE_PROMPT_E_MATRIZ_DE_CORES_POD.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/atelier/ENGENHARIA_DE_PROMPT_E_MATRIZ_DE_CORES_POD.md) e [`docs/atelier/ENGENHARIA_REVERSA_DE_ARTES.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/atelier/ENGENHARIA_REVERSA_DE_ARTES.md).
        *   Script Python [`scripts/mdv_scanner.py`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/mdv_scanner.py) (NumPy + Pillow) para extração matemática de pixels (`negative_space_percent`, espessura de traço `1px-3px`, vetores de Sobel `45°` vs. `90°` e entropia zonal `3x3`).
    *   **Pasta-Projeto `Testes` & Obra Inaugural `AVA-TEST-001` (`public/imagens/projetos/Testes/`):**
        *   Arquivada a obra **[`AVA-TEST-001_jazz_dancer_3d_75deg.jpg`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/projetos/Testes/AVA-TEST-001_jazz_dancer_3d_75deg.jpg)** (*Bailarina de Jazz em Salto 3D — 75° Z-Axis Foreshortening*) com seu JSON de Escrita completo de 26 chaves ([`AVA-TEST-001_writing_matrix26.json`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/projetos/Testes/AVA-TEST-001_writing_matrix26.json)).
    *   **Camada de Persistência PostgreSQL & Compilador Prompt-to-Image ([`src/lib/artworks.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/lib/artworks.ts) & [`src/app/api/artworks/route.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/artworks/route.ts)):**
        *   Persiste **exclusivamente o JSON de Escrita (26 Chaves)** nos 4 Eixos Canônicos (*I. Ontológico `01-07`*, *II. Epistemológico `08-16`*, *III. Metodológico `17-24`*, *IV. Extensão MDV `25-26`*), validando o Subprocesso de Desvinculação Autoral (`mutated_keys_count >= 7`) e gerando o hash criptográfico real **SHA-256** (`crypto.createHash('sha256')`).
        *   Painel [`/admin/atelier`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atelier/page.tsx) atualizado com Editor Interativo das 26 Chaves, Compilador **Prompt to Image** em tempo real, filtro por Pasta-Projeto (`Testes`, `Coleção Sem Limites`, `Op-Art Reload`) e chaveamento 1-clique `✓ Registrado: SIM / NÃO`.

*   **🚚 ENGENHARIA REVERSA DA API GRAPHQL INTELIPOST / J&T EXPRESS & DIVISÃO DE ALÇADAS PRODUÇÃO vs. SAC (`/api/sac/tracking`, `/admin/producao` & `/admin/atendimento`) ✅:**
    *   **Conexão Direta na API GraphQL da Transportadora (`POST https://tracking-graphql.intelipost.com.br/`):**
        *   Extraído o schema GraphQL do portal `status.ondeestameupedido.com/tracking/1168/755460927` (`clientId: "1168"` da Dimona) e criada a rota [`/api/sac/tracking`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/sac/tracking/route.ts).
    *   **Diagnóstico Real dos Tempos & Gargalo do Pedido `#755460927`:**
        1. **Produção Industrial (Dimona Silk HD):** Pago em `17/11 02:11` ➔ Etiqueta & Despacho CD em `20/11 09:30` = **`3d 07h (79.3h)`** (🟢 SLA Industrial 100% cumprido).
        2. **Gargalo de Doca / Espera por Coleta:** Despachado CD em `20/11 09:30` (sexta/feriado Consciência Negra) ➔ `COLETADO` pela J&T Express em `23/11 18:20` (segunda) = **`3d 09h (78.8h)`** parado na doca aguardando coleta.
        3. **Trânsito Rodoviário Interestadual (J&T Express RJ ➔ ES):** Coletado no RJ em `23/11 18:20` ➔ **Chegada na Filial Vitória/ES** em `24/11 15:45` = **`21h 25m`** (previsão de entrega: `27/11/2026`).
    *   **Fronteira Organizacional Definida no Sistema (Produção vs. SAC):**
        *   **`Depto 04 · Produção` (Armando — [`/admin/producao`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/producao/page.tsx)):** Alçada encerra estritamente em **`4. Pronto na Doca / Aguardando Coleta`**, transbordando a NF-e ao Financeiro (Flávio) e o Rastreio Logístico ao SAC (Gustavo).
        *   **`Depto 05 · SAC` (Gustavo — [`/admin/atendimento`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/atendimento/page.tsx)):** Recebeu a **Torre Logística Pós-Coleta & Comunicação com o Cliente**, com linha do tempo ao vivo da API J&T/Intelipost, detector automático de gargalo de coleta e gerador de comunicado proativo de WhatsApp para o cliente.

*   **🏛️ TAREFA 1 CONCLUÍDA & VALIDADA EM PRODUÇÃO: ESTILIZAÇÃO PALHA/MARFIM DAS TELAS MANTIDAS & CORREÇÃO DO CHAVEAMENTO DE COLEÇÕES DA VITRINE ✅:**
    *   **Padronização Visual (`#EFE4CC` / `#DFCFA8` / `#FAF6EE`):** Modernizadas 100% em CSS Modules as telas `/admin/grid-manager`, `/admin/media`, `/admin/stock`, `/admin/design-system` e `/admin/dashboard`, eliminando o fundo preto legado.
    *   **Rota Unificada [`/api/collections`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/api/collections/route.ts) & Ciclo de Vida React (`key={currentCollection.id}`):** Resolvido o congelamento de estado do React ao alternar coleções no seletor do Grid Manager e da Biblioteca de Mídia, garantindo que o botão **`[ ⚡ Definir esta Coleção como Vitrine Ativa ]`** apareça imediatamente e reflita na Vitrine pública (`/`).

---

## 1.0. Histórico Imediato Anterior (23/11/2026 · Noite)

*   **👑 ENGENHARIA REVERSA (REA) COMPLETA DA FÁBRICA KING & PITCH DE PERMUTA DISPARADO (`docs/KING/`) ✅:**
    *   **Pasta Dedicada Criada:** `docs/KING/` criada fora de Fornecedores, isolando o projeto estratégico de expansão fabril e criação de novo polo próprio em SP.
    *   **Auditoria REA nos Bundles de Produção da King (`fabricaking.com.br`):**
        *   **Stack Real Identificada:** Construtor **Lovable.dev** (Project ID `lovp_0b309z81x28fpt8hqbk1bqwear`), **TanStack Start / TanStack Router (TSR)**, runtime Rolldown/Vite (`rolldown-runtime-hePW80VL.js`), Cloudflare R2 (`pub-bb2e...r2.dev`) com proxy `/__l5e/assets-v1/...`.
        *   **Banco de Dados Operacional Real:** As Ordens de Produção (OPs) rodam em um aplicativo **Glide Apps** (`status_glide`).
        *   **O Gargalo de Ouro Comprovado pelo Código:** No bundle `op-detalhe-DzUAJHRz.js`, a origem dos pedidos é estritamente: `l.origem === 'manual' ? 'Lançamento manual' : 'Lote de PDFs'`. A fábrica **NÃO possui API**; os pedidos são digitados à mão ou baixados de PDFs de e-mail/WhatsApp.
        *   **A Trava de 5 MB:** No bundle `enviar-arte-DkfQQFaL.js`, o código bloqueia qualquer upload acima de 5 MB (`5242880` bytes), impedindo que marcas enviem matrizes profissionais em 300 DPI (15 MB a 50 MB) e redirecionando o cliente de volta para o WhatsApp da Adriane.
    *   **Dossiê Técnico Salvo:** [`docs/KING/AUDITORIA_ENGENHARIA_REVERSA_REA_FABRICA_KING.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/KING/AUDITORIA_ENGENHARIA_REVERSA_REA_FABRICA_KING.md) e projeto atualizado em [`docs/KING/PROJETO_PARCERIA_TECNOLOGICA_KING_CONNECT.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/KING/PROJETO_PARCERIA_TECNOLOGICA_KING_CONNECT.md).
    *   **Mensagem Executiva de Abordagem Disparada (WhatsApp · 23/11 às 23:26):**
        *   Enviada pelo Genera Armando com tom extremamente didático, coloquial, sem jargões em inglês e com alta inteligência psicológica:
        *   *"Anderson e Adriane, bom dia! Estivemos olhando com calma o site e o atendimento de vocês... Para fins de referência, entrem no site da Dimona, de estamparia sob demanda (https://www.camisadimona.com.br/estudio/)... Como temos e-commerce próprio nesse ramo, temos interesse em estudar um modelo baseado em permuta: seus produtos pelo nosso sistema. Se fizer sentido para vocês, damos prosseguimento a essa ideia"*.

*   **🤖 NOVO BOTÃO `AGENTES`, HUB `/admin/agentes` & TELEMETRIA NA DIRETORIA EXECUTIVA ✅:**
    *   **Botão `🤖 AGENTES` no Header Principal:** Removido o botão redundante `🚨 CONVOCAR REUNIÃO` de perto da Logo, substituindo-o pelo botão com visual vidro fumê `🤖 AGENTES` no `AdminHeader.tsx`.
    *   **Nova Página Dedicada (`/admin/agentes`):** Hub completo de monitoramento dos 16 agentes autônomos da Mesa Redonda com filtros por diretoria e status em tempo real.
    *   **Telemetria Reincorporada à Diretoria:** A seção de Telemetria foi reinserida na base da página de Diretoria Executiva (`/admin/diretoria`), com cards clicáveis que abrem o dossiê modal de atribuições de cada agente (`AgentDossierModal`).
    *   **Correção dos LEDs de Presença Societária:** Apenas o sócio logado (`armando`) exibe LED verde (`#059669`). Sócios ausentes (`flavio`, `tripoint`, `gustavo`) agora exibem LED âmbar/amarelo (`#D97706`). Fundo preto chapado do nome do sócio removido, mantendo o tom palha nobre (`#FAF6EE`).
    *   **Substituição do Preto Chapado por Vidro Fumê Translúcido:** Botões ativos (`🏛️ Diretoria`, cards de decisão e controles) padronizados com `rgba(0, 0, 0, 0.46)` e `backdrop-filter: blur(12px)`.

*   **🚚 ATUALIZAÇÃO DO PEDIDO DIMONA #755-460-927 ("PEDIDO ENVIADO" VIA J&T EXPRESS) ✅:**
    *   Auditoria do e-mail oficial recebido da Dimona em 23/11/2026 às 17:24 (`docs/Fornecedores/Dimona/Gmail - Pedido enviado ;D.pdf`).
    *   Status do lote físico das 6 amostras avançou para **`Pedido Enviado`** (ID 26) via transportadora **J&T Express**, total R$ 472,80 pago via PIX, com previsão de entrega em Vitória/ES em **26/11/2026**.
    *   Atualizados: `/admin/producao` (Stepper com etapa 4 concluída e etapa 5 ativa), rota `/api/production/samples` e card de decisão executiva `DEC-POD-02`.
    *   **Compilação Turbopack / Next.js:** Build executado e validado com **100% de sucesso (`Exit code 0`)**.

*   **🏛️ PLANEJAMENTO & PROTÓTIPO DA SALA DE REUNIÕES E CHAT SOCIETÁRIO (`docs/CHAT/`) ✅:**
    *   **Arquivos Criados & Homologados:**
        1. **Plano Técnico Completo:** [`docs/CHAT/PLANO_IMPLEMENTACAO_SALA_REUNIOES_CHAT.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/CHAT/PLANO_IMPLEMENTACAO_SALA_REUNIOES_CHAT.md)
        2. **Protótipo Interativo Funcional (CSS Real do Painel `#EFE4CC` / `#DFCFA8` / `#000000`):** [`docs/CHAT/prototipo_chat_societario.html`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/CHAT/prototipo_chat_societario.html)
    *   **Novo Topo do Painel em 2 Linhas (2 Cards Horizontais Independentes):**
        *   **Linha 1 (Card Superior):** Logo Oficial Preta ampliada (`68px`, `/imagens/AMOSTRAS/LOGOS/LOGO SEM LIMITES PRETO.png`, substituindo o antigo card "COCKPIT") + Card **`[ 🚨 CONVOCAR REUNIÃO ]`** + Card **`[ 💬 SALA DE REUNIÕES ]`** + Faixa **`CONECTADOS (4/4)`** (`🟢 Armando`, `🟢 Flávio`, `🟢 Tripoint`, `🟢 Gustavo` + Convidados Nível 2) + Botão **`🔑 Senha`** + **`↗ Vitrine`** (sem botão redundante de "Centralizar Sala").
        *   **Linha 2 (Card Inferior):** **`🏛️ Diretoria`** + os **8 Departamentos** em linha única limpa e uniforme.
    *   **Trava Obrigatória de "Nomear a Pauta" ao Convocar Reunião:** Quando um sócio clica em `🚨 CONVOCAR REUNIÃO` (ou `+ NOVA`), a Sala abre com todas as funções travadas/desabilitadas até que ele digite e grave o **Nome da Pauta** (que passa a figurar na lista de Pautas e preenche automaticamente o campo **Assunto**), impedindo conversas desorganizadas.
    *   **Hub Oficial de Documentos Corporativos (Não-Mídia):** Porta única para anexar documentos jurídicos, fiscais, contábeis e comerciais com campo de Assunto e explicação contextual, seletor **`🎯 ANEXAR / ENVIAR PARA: [TODOS | Flávio | Armando | Tripoint | Gustavo | 🔑 Convidado Nível 2]`**, caixinha **`☑️ Enviar para mim também`** e botão compacto de envio com **Flecha em 45° para cima (`↗`)**.
    *   **Agente Porteiro do Conselho (Arauto Societário):** Publica recibo oficial na Sala e dispara aviso via WhatsApp/E-mail para os sócios selecionados (e cópia para o remetente, se marcado) informando o anexo e seu Assunto.
    *   **Controle de Senhas em 2 Níveis de Acesso (`🔑 Senha`):**
        *   **Nível 1 (Somente Painel):** Para convidados ou operadores externos (como atendente terceirizado do SAC) que acessam apenas o Painel sem entrar na Sala de Reuniões.
        *   **Nível 2 (Painel + Sala de Reuniões):** Para especialistas como o **Contador**, que ao entrar aparece em `CONECTADOS (4+1)`, entra automaticamente como botão selecionável em **`ANEXAR / ENVIAR PARA`** e participa da **Sala de Vídeo** com compartilhamento de tela.
    *   **Próximo Passo na Próxima Sessão:** Executar a implantação do código nas 5 fases descritas em [`docs/CHAT/PLANO_IMPLEMENTACAO_SALA_REUNIOES_CHAT.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/CHAT/PLANO_IMPLEMENTACAO_SALA_REUNIOES_CHAT.md).

*   **📈 DIVISÃO CONCEITUAL DO MARKETING (`06` vs. `07`), NOMENCLATURA ENXUTA (`05 · SAC`) & POLÍTICA DE TERCEIRIZAÇÃO DO SAC (`docs/REUNIAO/04_DIVISAO_MARKETING_E_TERCEIRIZACAO_SAC.md`) ✅:**
    *   **Nomenclatura Definitiva dos Departamentos `05`, `06` e `07`:**
        *   **`05 · SAC` (Gustavo):** Eliminado o pleonasmo *"Atendimento & SAC"*.
        *   **`06 · Marketing de Vendas` (Gustavo):** Substitui *"Vendas, Tráfego & Canais"*. Quem vende é o E-commerce e os Canais; o departamento analisa KPIs de tráfego, traça o plano de investimentos estratégicos, convoca reunião, investe segundo o consenso 4/4, analisa resultados e repete o ciclo.
        *   **`07 · Marketing de Produto` (Tripoint):** Substitui *"Marketing & Branding"*. Cria a estratégia da Coleção, o tema das estampas e a exposição visual da mercadoria (Visual Merchandising) no Instagram (Trios 3x3) e na Vitrine Canônica.
    *   **Cláusula Anti-Sobrecarga e Gatilho de Terceirização do SAC (5 Atendimentos Humanos):**
        *   95% a 98% dos atendimentos são resolvidos pelos Agentes de IA (`Concierge 24/7` e `Discriminador de Ocorrências`).
        *   Ao atingir o gatilho de **5 atendimentos humanos recorrentes**, a fila humana é terceirizada para um **Secretariado Virtual Compartilhado / Call Center BPO** (custo levantado no Brasil: **R$ 600 a R$ 850/mês** para franquia de **75 a 150 chamados humanos/mês**, equivalente ao lucro de ~6 camisetas/mês), operando no Painel com **Senha Convidado Nível 1**.
        *   Documentado em [`docs/REUNIAO/04_DIVISAO_MARKETING_E_TERCEIRIZACAO_SAC.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/04_DIVISAO_MARKETING_E_TERCEIRIZACAO_SAC.md) e indexado em [`docs/REUNIAO/INDEX.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/INDEX.md).

---

## 1.1. Histórico Imediato Anterior (21/11/2026)

*   **⚖️ INTELIGÊNCIA FISCAL REFORMA TRIBUTÁRIA (RTC — LC 214/2025 · CBS & IBS NO SIMPLES NACIONAL) (`/admin/juridico` & `Dr. Lex`) ✅:**
    *   **Auditoria do Motor Oficial da Receita Federal (`ReceitaFederal/calculadora-rtc-simples-nacional` v1.0.2):** Decisão arquitetural de **não instalar o container Java 25 / Spring Boot na VPS Contabo** (0% overhead de JVM, pois a montagem e validação do grupo XML `<IBSCBS>` na NF-e 55 são executadas nativamente na camada do **Bling ERP v3**).
    *   **Trava Fiscal `REG-011` (`NCM × cClassTrib`):** Adicionado o item #15 ao Checklist Fiscal do Bling ERP e painel visual em [`/admin/juridico`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/juridico/page.tsx) orientando o vínculo obrigatório do NCM `6109.10.00` (vestuário de algodão) com o código `cClassTrib` e `CST` de IBS/CBS na virada 2026 ➔ 2027.
    *   **Estratégia Híbrida B2C (Pelo DAS) vs. B2B (Crédito Integral):** Incorporada ao consultor **Dr. Lex** e à documentação do Bling ([`docs/INTEGRACOES/HUB_ERP_BLING/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/HUB_ERP_BLING/README.md)) a distinção da LC 214/2025 entre o recolhimento por dentro do DAS (Anexo I reduzido para o varejo B2C) e a opção pelo regime regular para transferência de crédito integral de CBS/IBS em grandes contratos B2B corporativos (Uniformes Reserva INK).

*   **📐 REBATISMO DO DEPTO 03 · ARQUITETURA & TI E ELIMINAÇÃO DO RELATÓRIO DE PONTO ✅:**
    *   **Identidade e Titularidade:** Depto 03 oficialmente renomeado de *Engenharia & TI* para **`Depto 03 · Arquitetura & TI`** em todo o sistema (`AdminHeader.tsx`, `AdminCockpitClient.tsx`, `/admin/diretoria` e `/admin/engenharia`), homenageando a formação acadêmica do Armando em Arquitetura e a arquitetura estrutural da AVA.
    *   **Eliminação do Risco de Desgaste Societário:** O bloco de monitoramento de expediente (tabela de entradas, saídas, tempo de permanência e IPs dos sócios) foi **100% removido** do Depto 03. Sócios não batem ponto e a presença não fica exposta no departamento do titular de TI.
    *   **Cultura de Reuniões da Mesa Redonda:** A Diretoria Executiva (`/admin/diretoria`) recebeu a nova seção institucional para alinhamento periódico (semanal/quinzenal) e governança madura via Urna de Votação 4/4, preservando apenas o LED sutil (🟢 Conectado / ⚪ Desconectado) na barra de comando.

*   **📊 3 MATRIZES ESPECÍFICAS DE DEPARTAMENTOS X DADOS DE API (DIMONA, PRINTFUL E RESERVA INK) ✅:**
    *   **Anti-Ruído Operacional:** Criadas 3 matrizes individuais e hiper-específicas para que nenhum sócio confunda recursos exclusivos de um fornecedor cobrando de outro (ex: Tripoint cobrando Mockups Realistas da Dimona ou Flávio cobrando estampa nas costas da Reserva INK).
    *   **Arquivos Gerados (Markdown + Planilha CSV):**
        1. **Dimona Dropsimples:**
           * MD: [`docs/INTEGRACOES/FORNECEDORES/DIMONA/MATRIZ_DEPTOS_API.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/DIMONA/MATRIZ_DEPTOS_API.md)
           * CSV: [`docs/INTEGRACOES/FORNECEDORES/DIMONA/matriz_deptos_api_dimona.csv`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/DIMONA/matriz_deptos_api_dimona.csv)
           * *Foco:* Silk HD Kornit (frente+costas), NF-e Olist com link Danfe e chave 44 dígitos, J&T Express. *Aviso:* Não possui Mockup Generator automático nem Bordado 3D.
        2. **Printful Brasil:**
           * MD: [`docs/INTEGRACOES/FORNECEDORES/PRINTFUL/MATRIZ_DEPTOS_API.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/PRINTFUL/MATRIZ_DEPTOS_API.md)
           * CSV: [`docs/INTEGRACOES/FORNECEDORES/PRINTFUL/matriz_deptos_api_printful.csv`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/PRINTFUL/matriz_deptos_api_printful.csv)
           * *Foco:* Mockup Generator de estúdio com modelos reais, Bordado 3D Puff com 15 cores de linhas, Packing Slip personalizado na caixa, estimativa prévia de custos. *Aviso:* Painel web em inglês e custo voltado a produtos de alto luxo.
        3. **Reserva INK:**
           * MD: [`docs/INTEGRACOES/FORNECEDORES/RESERVA_INK/MATRIZ_DEPTOS_API.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/RESERVA_INK/MATRIZ_DEPTOS_API.md)
           * CSV: [`docs/INTEGRACOES/FORNECEDORES/RESERVA_INK/matriz_deptos_api_reserva_ink.csv`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/RESERVA_INK/matriz_deptos_api_reserva_ink.csv)
           * *Foco:* Prestígio da grife para uniformes B2B corporativos e propaganda, saques e extratos via API, simulação de frete para lotes. *Aviso:* PROIBIDO solicitar estampa nas costas (apenas frente).
    *   **Validação Técnica:** `npx tsc --noEmit` validado com 0 erros.
    *   **Governança & Anti-Omissão Societária:** Criado o repositório soberano para evitar "salamada de informações" e garantir que nenhum dos 4 sócios fique bloqueado fora de nenhum departamento.
    *   **Separação Técnica vs. Mídias:** Documentações técnicas, Swagger OpenAPI, credenciais e gabaritos separados das artes de vestuário.
    *   **Diretórios e Manuais Criados:**
        1. [`docs/INTEGRACOES/INDEX.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/INDEX.md): Mapa geral das 3 camadas (Canais ➔ Bling Hub ➔ Fornecedores PoD).
        2. [`docs/INTEGRACOES/FORNECEDORES/DIMONA/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/DIMONA/README.md): API REST v2, Chave `.env`, Webhook `https://www.ava-vitoria.com.br/api/webhooks/dimona`, catálogo de 975 SKUs e planilha de pedidos em lote.
        3. [`docs/INTEGRACOES/FORNECEDORES/PRINTFUL/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/PRINTFUL/README.md): Bearer Token homologado, análise do `openapi.json` (41 endpoints), Boné High Profile com Bordado 3D (Custo R$ 100 / Venda R$ 229 / Lucro R$ 129).
        4. [`docs/INTEGRACOES/FORNECEDORES/RESERVA_INK/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/FORNECEDORES/RESERVA_INK/README.md): Especificação OpenAPI `api-1.yaml`, tabelas de custos e diretriz B2B Corporativa (Uniformes empresariais/escolares com estampa frontal e prestígio da marca Reserva).
        5. [`docs/INTEGRACOES/HUB_ERP_BLING/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/HUB_ERP_BLING/README.md): O integrador fiscal e operacional central que conecta as 10 vitrines à SEFAZ (NF-e 55) e aos fornecedores PoD.
        6. [`docs/INTEGRACOES/CANAIS_DE_VENDA/README.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/INTEGRACOES/CANAIS_DE_VENDA/README.md): Matriz comparativa das 10 vitrines (Amazon, ML, Shopee, Site Próprio, etc.), taxas, prazos de repasse e padrão de ficha cadastral.
    *   **Compilação & Validação:** Next.js 16 (Turbopack) compilado com **100% de sucesso em 9.0s (`npm run build`)** com 0 erros de tipagem TypeScript.

*   **🏭 NOVO COCKPIT INDUSTRIAL DE PRODUÇÃO & 3 FORNECEDORES POD (`/admin/producao`) ✅:**
    *   **Menu Polimórfico de 3 Fornecedores:**
        1. `[ 🏭 Dimona Dropsimples ]` (Silk HD Kornit, 6 amostras em Aguardando Coleta, NF-e #114273 e J&T Express).
        2. `[ 🌐 Printful Brasil ]` (Token Bearer 200 OK, Bordado 3D em Bonés High Profile Mescla/Preto e Malhas Ring-Spun).
        3. `[ 👔 Reserva INK ]` (Estratégia B2B Corporativo: Uniformes para empresas/escolas com estampa frontal e simulador de lotes).
        4. `[ 📋 Kanban PoD ]` (5 etapas industriais unificadas com card vivo em Expedição/Rastreio).
    *   **Implementação das 6 Melhorias do Genera:**
        *   **Campo Quantidade (`Qtd`):** Tabela de amostras e pedidos agora com coluna explícita de unidades (`1 un`), multiplicador de custo unitário e somatório total (6 un · R$ 408,60).
        *   **Stepper Visual de Ciclo de Vida:** Barra de progresso de 5 etapas (`Pedido/PIX` ➔ `Silk HD` ➔ `Controle Qualidade` ➔ `Aguardando Coleta` ➔ `Despacho`).
        *   **Gabinete de Transbordo Executivo:** Botões funcionais para transbordar a Danfe para o Flávio (Financeiro) e o rastreio J&T para o Gustavo (SAC).
        *   **Terminal de Auditoria JSON:** Gavetas retráteis `{ } Inspecionar JSON API` para inspecionar os payloads brutos da Dimona e da Printful.
    *   **Nova Rota Printful:** `/api/production/printful/status` ativa com leitura em tempo real dos 6 escopos aprovados.
    *   **Validação Completa:** `npx tsc --noEmit` aprovado com 0 erros e `npm run build` compilado com 100% de sucesso em 9.3s!

*   **🌐 HOMOLOGAÇÃO DA PRINTFUL BRASIL API (TOKEN REST FULL ACCESS) (`.env` & `developers.printful.com`) ✅:**
    *   **Chave Homologada no `.env`:** Inserida `PRINTFUL_API_KEY="ur14bwJFkkx2g7gUOImFKeIDKkgWn7uxAbEI5Jb3"` e `PRINTFUL_API_URL="https://api.printful.com"`.
    *   **Teste de Conexão em Tempo Real:** Executada requisição autenticada via Bearer Token ao endpoint `/oauth/scopes` e `/products`, retornando **HTTP 200 OK** com acesso total a `orders`, `stores_list`, `sync_products`, `file_library`, `webhooks` e `product_templates`.
    *   **Estratégia Confirmada:** Printful oficializada como segundo fornecedor estratégico da AVA (focado em bonés estruturados de luxo com bordado 3D e peças ring-spun internacionais, R$ 0 de mensalidade fixa e sem intermediação opaca da Zoop).

*   **🚚 INTEGRAÇÃO EM TEMPO REAL DA DIMONA API V2 & RASTREAMENTO DO PEDIDO #755-460-927 (`/admin/producao` & `/api/production/samples`) ✅:**
    *   **Chave Homologada no `.env`:** Inserida `DIMONA_API_KEY="49b5a2a652ec0f60cef407983cd8f84c"` e `DIMONA_API_URL="https://admin.camisadimona.com.br/api/v2"`.
    *   **Mudança de Status Detectada & Persistida:** O status do lote oficial das 6 amostras físicas avançou de `Em Fabricação` para **`Aguardando Coleta`** (Status ID 23) em apenas 3 dias de produção da fábrica em Silk HD.
    *   **Dados Capturados em Tempo Real:**
        *   **Transportadora:** J&T Express (`shipping_method_name: "J&T"`).
        *   **Link Direto de Rastreamento:** `http://status.ondeestameupedido.com/tracking/1168/755460927`.
        *   **Nota Fiscal Eletrônica Emitida:** NF-e nº `114273` (Série 1), Chave `33261129349123000114550010001142731588011596` e link Danfe direto da Olist ERP.
    *   **Nova Rota de Backend (`/api/production/samples`):** Conecta à Dimona API via `fetch` autenticado no cabeçalho `api-key`, sincroniza e persiste o lote e laudos na tabela `site_settings` do PostgreSQL (`dimona_samples_755460927`).
    *   **Atualização do Painel de Produção (`/admin/producao`):**
        *   Aba **Amostras Físicas:** Cabeçalho com badge vivo `🔵 Aguardando Coleta`, botão de sincronização manual `[🔄 Sincronizar com Dimona API]`, ribbon com dados da J&T, link da NF-e e tabela das 6 peças atualizada.
        *   Aba **Kanban PoD:** Pedido `#755-460-927` posicionado dinamicamente na coluna `4. Expedição / Rastreio`.
    *   **Validação Completa:** `npx tsc --noEmit` aprovado com 0 erros e `npm run build` compilado com 100% de sucesso em 12.5s.

*   **🔑 LOGIN SOCIETÁRIO SEM FRICÇÃO, TROCA E RECUPERAÇÃO DE SENHA (`ensureUsers.ts` & `AdminHeader.tsx`) ✅:**
    *   **5 Contas Individuais Provisionadas:** Usuários `admin`, `armando`, `flavio`, `tripoint`, `gustavo` criados automaticamente via script de auto-provisionamento com bcrypt e senha inicial `admin123`.
    *   **Autonomia do Sócio:** Botão **`🔑 Senha`** integrado ao `AdminHeader` permitindo que cada sócio logado altere sua própria senha no banco PostgreSQL.
    *   **Recuperação Discreta:** Gaveta "Esqueci minha senha" na tela `/admin/login` com validação de chave mestra ou e-mail, impedindo que qualquer sócio fique bloqueado fora do painel.

*   **🟢 MONITORAMENTO DE PRESENÇA EM TEMPO REAL & AUDITORIA EXCLUSIVA DO SENTINELA (`/admin/engenharia`) ✅:**
    *   **Desacoplamento de Votação:** Indicadores de presença em tempo real (🟢 Conectado / ⚪ Desconectado) na faixa da Diretoria Executiva em `/admin`, operando estritamente como monitoramento de presença operacional sem interferência nos crachás de votação deliberativa.
    *   **Persistência Heartbeat:** Nova tabela `UserSessionLog` no PostgreSQL (`schema.prisma`), registrando pings automáticos a cada 45 segundos via `/api/presence/ping`.
    *   **Painel Exclusivo do Sentinel Security:** Os relatórios diários de frequência (horário de entrada, última saída, tempo total conectado) e a trilha de auditoria recente foram alocados estritamente dentro do departamento do **Sentinel Security** (`/admin/engenharia`), com botão de atualização manual e timer de 30s.

*   **📦 MATRIZ DE ASSINATURAS, APIS E CUSTOS FIXOS DOS 23 AGENTES (`/admin/financeiro/assinaturas`) ✅:**
    *   **Página e API Operacionais:** Novo módulo `/admin/financeiro/assinaturas` (com API `/api/financeiro/subscriptions` e biblioteca `src/lib/subscriptionsData.ts`), desenhado 100% no padrão palha tone-on-tone (`#DFCFA8` / `#EFE4CC`).
    *   **Mapeamento dos 23 Agentes:** As 14 ferramentas e APIs do ecossistema foram detalhadamente mapeadas com seus agentes dependentes diretos, sócios responsáveis e o impacto severo caso o plano não seja pago.
    *   **Custo Fixo Mensal:**
        *   *Cenário Enxuto / Validação (MEI Ativo):* **~R$ 489,91 / mês**.
        *   *Cenário com Magnific AI (em teste por Tripoint):* **~R$ 604,91 a R$ 714,91 / mês**.
        *   *Cenário Multi-Hub (com Reserva INK R$ 159/mês):* **~R$ 912,91 / mês**.
    *   **Mapeamento de Titularidade (Ressarcimento de Armando):** Identificados **R$ 209,33/mês** atualmente pagos no cartão pessoal de Armando (Contabo VPS, Google AI Studio/Gemini, Registro.br), com recomendação de transição para a conta PJ da AVA e ressarcimento contábil após os primeiros recebimentos.
    *   **Tabela de Lojista na Dimona:** Mapeado que a Dimona Dropsimples é R$ 0 de mensalidade fixa mas cobra preço de consumidor final sem CNPJ. Para destravar o **custo de fábrica real de R$ 38 a R$ 58**, deve-se homologar o **CNPJ e a Inscrição Estadual ativa (já existentes)** no canal B2B Corporate.
    *   **Convocação de Votação 4/4 na Urna:** Modal integrado que permite ao Financeiro (Flávio) ou qualquer sócio convocar deliberação de nova assinatura com cobrança direta na Urna.

*   **⚖️ NEUTRALIDADE INSTITUCIONAL & FLEXIBILIZAÇÃO DE CRONOGRAMA ✅:**
    *   **Neutralidade Societária:** Removidas menções explícitas e prematuras a porcentagens societárias ("25% cada", "divisão em 4 cotas") antes da formalização do Contrato Social em reunião presencial. Substituídas por termos de governança institucional ("Diretoria Executiva · Voto Deliberativo", "Minuta do Contrato Social").
    *   **Flexibilização de Prazos:** Substituídos prazos rígidos ("01 de Dezembro" / "Natal 2026") por termos neutros ("Drop Inaugural / Lançamento"), respeitando o tempo de desenvolvimento da coleção do Tripoint.
    *   **Novo Documento de Reunião:** Criado [`docs/REUNIAO/03_PLANO_CUSTOS_FIXOS_ASSINATURAS_E_MEI.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/03_PLANO_CUSTOS_FIXOS_ASSINATURAS_E_MEI.md).

*   **🏛️ REESTRUTURAÇÃO DE GOVERNANÇA SOBERANA, 8 DEPTOS SIMÉTRICOS (2 POR SÓCIO) & URNA DE VOTAÇÃO 4/4 ✅:**
    *   **Camada Soberana — Diretoria Executiva (`/admin/diretoria`):**
        *   A **Diretoria Executiva** foi separada conceitualmente e visualmente da camada operacional, subindo para a **Camada Soberana de Comando** (botão dourado `🏛️ Diretoria` ao lado da Logo Selo Branca no [`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx) e faixa soberana no topo do [`AdminCockpitClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminCockpitClient.tsx)).
        *   Formalizada a igualdade societária dos **4 Sócios (25% cada)** com divisão simétrica exata de **2 Departamentos Operacionais por Sócio** conforme vocação:
            *   **Armando (*Genera*):** `02 · Engenharia & TI` + `03 · Produção & Fornecedores`
            *   **Flávio:** `01 · Jurídico & Compliance` + `08 · Financeiro, Fiscal & ERP`
            *   **Tripoint:** `06 · Marketing & Branding` + `07 · Atelier Criativo & Mídias`
            *   **Gustavo:** `04 · Atendimento & SAC` + `05 · Vendas & Canais`
    *   **Criação do Novo `Depto 05 · Vendas, Tráfego & Canais Comerciais` ([`/admin/vendas`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/vendas/page.tsx) — Titular: Gustavo):**
        *   Desmembrado de Marketing para focar em performance comercial: Termômetro Preço vs. Conversão, Simulador de Impulsionamento & Tráfego Pago (ROAS / Visitas / Pedidos) e Painel de Relacionamento e Taxas dos **10 Canais de Vendas Nacionais**.
    *   **🗳️ Urna de Votação Societária 4/4 & Cobrador Automático (WhatsApp + E-mail):**
        *   Inspirada na Lei de Precificação do Genera (*"Se o preço estiver baixo, você nada e morre na praia; se estiver alto, você não sai do lugar e morre ali mesmo"*), toda decisão estratégica ou alteração de Margem/Precificação ([`/admin/financeiro`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/financeiro/page.tsx)) passa pela **Urna de Votação dos 4 Sócios**.
        *   Cada card na **Fila de Decisões Executivas** exibe os **4 Crachás Interativos de Voto** (`Armando`, `Flávio`, `Tripoint`, `Gustavo` — 🟢 `Aprovou`, 🟡 `Pendente`, 🔴 `Revisão`) e o botão **"📲 Cobrar WhatsApp/E-mail"** para cobrar nominalmente os sócios pendentes.
    *   **🤖 Telemetria Ativa & Dossiê Interativo dos 23 Agentes de IA ([`agentDossierData.ts`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/agentDossierData.ts) & [`AgentDossierModal.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AgentDossierModal.tsx)):**
        *   Sinalização luminosa aeronáutica: **🟡 Amarelo Âmbar (Em Prontidão / Stand-by)** por padrão e **🟢 Verde Esmeralda (Em Atividade)**.
        *   Clique em qualquer agente abre o Modal de Ajuda Societária com 4 seções didáticas: **1. O que faz**, **2. Por que faz**, **3. Como faz** (reescrito em linguagem analógica simples, sem jargões pesados de TI) e **4. Economia** (tempo, estresse e dinheiro economizados).
        *   Adicionados: **Sentinel Security** (Segurança Cibernética & Portaria Digital), **Cobrador de Consenso 4/4** (Urna & WhatsApp/E-mail), **Analista de Tráfego & ROAS** e **Gestor dos 10 Canais**.
    *   **🔗 Unificação Total do `AdminHeader.tsx` em 100% das Telas do Painel:**
        *   Substituído o cabeçalho antigo legado nas páginas [`/admin/design-system`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/design-system/page.tsx), [`/admin/grid-manager`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/grid-manager/page.tsx), [`/admin/media`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/media/page.tsx) e [`/admin/stock`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/stock/page.tsx) pelo `AdminHeader` unificado (com Logo Selo Branca Home `/admin`, botão `🏛️ Diretoria` e barra `01` a `08`).

*   **✨ REFINAMENTO VISUAL & UX DO COCKPIT ADMIN & HEADER ([`AdminHeader.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminHeader.tsx) & [`AdminCockpitClient.tsx`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/admin/AdminCockpitClient.tsx)) ✅:**
    *   **Inversão Estratégica de Seções:** Os **Departamentos Operacionais da Empresa** agora assumem o topo da página principal `/admin`, seguidos da **Fila de Decisões Executivas** e da **Telemetria dos Agentes de IA da Mesa Redonda** no rodapé.
    *   **Logo Selo Ampliada e Barra Imponente:** Aumentada a altura do menu para `min-height: 80px` (com `padding: 16px 28px`), expandindo a **Logo Selo Branca** para **52px**, garantindo presença marcante e elegância como botão de retorno à Home (`/admin`).
    *   **Eliminação do Card Informativo do Topo:** Removido o banner redundante *"Cockpit Central — Ambiente de comando executivo..."*, dando foco imediato às operações da loja.
    *   **Título Sucinto da Fila:** Ajustado para **"Fila de Decisões Executivas"** (sem redundâncias).
    *   **Validação Completa:** `npx tsc --noEmit` aprovado com 0 erros e `npm run build` compilado com sucesso!

*   **🏆 IMPLEMENTAÇÃO DO PACOTE 3 CONCLUÍDA — ARQUITETURA COMPLETA DOS 8 DEPARTAMENTOS HOMOLOGADA! ✅:**
    *   **Depto 07 — Atelier Criativo & Mídias (`/admin/atelier`):**
        *   Unificação do estúdio em 3 abas operacionais:
            *   *Aba 1 (Projetos & Coleções):* Gerenciador de Coleções e Vitrine Oficial, com o botão **`[★ Vitrine Ativa da Loja]`** e acesso direto ao Grid Manager da vitrine Balenciaga.
            *   *Aba 2 (Biblioteca Geral de Mídias):* Grid uniforme de 9 colunas com Lightbox, uploads por coleção e visualizador de alta resolução.
            *   *Aba 3 (Artes Matrizes 300 DPI & Prompts):* Catálogo de matrizes de alta resolução (Dimona `3435×4680` e Reserva INK `4200×4800`), registro de autoria SHA-256 e inspetor de prompts MDV (26 chaves).
    *   **Depto 04 — Produção & Fornecedores (`/admin/producao`):**
        *   4 abas: Gestão de Amostras Físicas Dimona (**Pedido `#755-460-927` de 6 peças pago via PIX**), Hub Multi-Supplier com botão interativo para auditoria preventiva de custos a cada 2h (`POST /api/production/suppliers/sync-prices`), Kanban PoD de 5 etapas e aba integrada com o Estoque Físico (`/admin/stock`).
    *   **Depto 05 — Atendimento & SAC Anti-Omissão (`/admin/atendimento`):**
        *   Fila operacional de trocas com o **Agente Discriminador** separando Arrependimento (CDC Art. 49) de Defeito de Fabricação PoD, aprovação de 1-clique para logística reversa e motor de transbordo aos 4 sócios via simulação de WhatsApp sob a **"Filosofia do Zagueiro-Artilheiro"**.
    *   **Depto 08 — Financeiro & Precificação Dinâmica (`/admin/financeiro`):**
        *   Painel de caixinhas numéricas de margem por categoria com salvamento e reindexação em lote em tempo real, **Chave Seletora de 2 Posições** (`INDEXADO` vs `DESINDEXAR NA BAIXA / RETER LUCRO EXTRA` com religamento automático ao superar o `cost_baseline`), calculadora de Unit Economics de lucro líquido real e Conector Bling ERP v3 (OAuth 1-clique).
    *   **Validação Completa:** `npx tsc --noEmit` aprovado com 0 erros e `npm run build` compilado com sucesso em 8.9s!

*   **🏛️ IMPLEMENTAÇÃO DO PACOTE 2 CONCLUÍDA COM SUCESSO (COCKPIT ADMIN & DEPTOS 01, 02, 03 E 06) ✅:**
    *   **Folha de Estilos Unificada (`src/app/admin/admin-cockpit.module.css`):**
        *   100% CSS Modules nativos com Estética da Subtração, fundo escuro premium de luxo (`#0C0D0E`), linhas divisórias de 1px (`rgba(255,255,255,0.08)`), tipografia leve e responsiva.
    *   **Barra de Navegação dos 8 Departamentos (`AdminHeader.tsx`):**
        *   Atalho universal presente em todas as páginas `/admin/*` permitindo alternar instantaneamente entre o Cockpit HUB e os 8 Departamentos, com link direto de volta à vitrine da loja.
    *   **Novo Cockpit Central Panorâmico (`/admin` via `AdminCockpitClient.tsx`):**
        *   **Fila de Decisões Executivas dos 4 Sócios (Human-in-the-Loop):** Alertas de amostras físicas Dimona, telemetria 2h de preços multi-supplier e status da transição fiscal com ações de 1-clique.
        *   **Cards Panorâmicos dos 8 Departamentos:** Visão integrada com status e métricas ao vivo de cada área.
        *   **Telemetria dos 19 Agentes de IA da Mesa Redonda:** Painel com o status operacional dos 19 agentes sob a regência do Maestro Lincoln.
    *   **Depto 01 — Diretoria Executiva (`/admin/diretoria`):**
        *   Quadro dos 4 Sócios com distribuição de 25% de cota social, simulador interativo de inauguração de Natal (unidades, ticket médio, faturamento bruto e margem líquida de 58%) e parecer estratégico do Maestro Lincoln.
    *   **Depto 02 — Jurídico & Compliance (`/admin/juridico`):**
        *   Diagnóstico do teto de 38 peças/mês do MEI vs LTDA Simples Nacional, checklist interativo com os 14 documentos fiscais para o Bling ERP e módulo de consultoria legal interativa com a IA **Dr. Lex**.
    *   **Depto 03 — Engenharia & TI (`/admin/engenharia`):**
        *   Telemetria em tempo real da VPS Contabo (`31.220.102.2`), HTTPS Certbot, processo PM2 `ava-vitoria` (porta 3000), integridade PostgreSQL/Prisma, rota `/llms.txt` e atalhos diretos para o Design System Dinâmico e Portaria da Loja (`SiteLock`).
    *   **Depto 06 — Marketing & Growth (`/admin/marketing`):**
        *   Diretriz de postagem no Instagram em **Trios 3x3 (Balenciaga)** espelhando a vitrine 9:16 do site, status do feed XML Meta Commerce Catalog (`/api/catalog/meta`) e simulador interativo da campanha viral **"EU TENHO CUPOM!"** com validação de senhas prefixadas de `1...` a `5...` (10% a 50% OFF).
    *   **Validação Completa:** `npx tsc --noEmit` aprovado com 0 erros e `npm run build` compilado com sucesso em 8.4s!

*   **🚀 IMPLEMENTAÇÃO DO PACOTE 1 CONCLUÍDA COM SUCESSO (FUNDAÇÃO & LOJA PÚBLICA) ✅:**
    *   **Evolução Aditiva do Banco de Dados (`schema.prisma`):**
        *   Model `Product` expandido com os campos de PoD/Matriz Canônica (`sku_master`, `product_category`, `supplier_provider`, `cost_price`, `cost_baseline`, `target_margin_percent`, `is_price_indexed`, `dimensions`, gabaritos `print_file_front_url`/`back_url`, e relação com `Artwork`).
        *   Novos models criados e sincronizados no PostgreSQL via `npx prisma db push`: `Artwork` (matrizes 300 DPI e MDV 26 chaves), `CategoryMarginRule` (caixinhas de margem e chave de 2 posições) e `SupplierCatalogItem` (telemetria 2h).
    *   **Motor Multi-Supplier & Precificação Inteligente (`src/lib/`):**
        *   `src/lib/suppliers.ts`: catálogo homologado completo (Dimona, Reserva INK, Montink, Hotprinti, Private Label e Estoque AVA).
        *   `src/lib/pricingEngine.ts`: regras de margem dinâmica, cálculo de preço e lógica da Chave de 2 Posições (`INDEXED` vs `HOLD_ON_DROP` com gatilho de reindexação automática ao superar o `cost_baseline`).
        *   Rotas de API criadas: `/api/categories/margins` (reindexação imediata), `/api/production/suppliers/sync-prices` (auditoria 2h de custos) e `/llms.txt` (manifesto para indexação IA/GEO).
    *   **Incrementos na Loja Pública (100% CSS Modules e Vitrine Balenciaga Intacta):**
        *   **Textura Halftone de Tela:** adicionado overlay sutil de pontilhado tátil de galeria (`body::before` com `radial-gradient` de opacidade 0.07) sobre o marfim `#FEFCF5` em `src/app/globals.css`.
        *   **Seção dos 10 Canais de Venda:** componente `SalesChannelsSection.tsx` + `SalesChannelsSection.module.css` posicionado no final da página inicial, antes do rodapé, conferindo autoridade nacional (Mercado Livre, Amazon, Google Shopping, SHEIN, Dafiti, TikTok Shop, Reserva, Instagram Shopping, Meta, Shopee).
        *   **Central do Cliente (`/atendimento` & `/trocas`):** botão "Atendimento" integrado ao cabeçalho global (`Header.tsx`) levando para a central com **Concierge IA 24/7**, **Portal de Trocas e Devoluções** (com triagem CDC Art. 49 vs Garantia PoD) e **Dúvidas & Políticas Legais**.
    *   **Validação Completa:** `npx tsc --noEmit` com 0 erros e `npm run build` do Next.js compilado com sucesso em 13.2s!

*   **🎉 ENCOMENDA OFICIAL DE AMOSTRAS FÍSICAS REALIZADA (DIMONA) ✅:**
    *   **NÚMERO DO PEDIDO DIMONA:** `# 755-460-927`
    *   **Data/Hora do Pedido:** 17/11/2026 às 02:11:53 (Horário de Brasília)
    *   **Valor Pago (PIX Instantâneo):** `R$ 472,80` (Frete 100% Grátis para Vitória/ES - Black Friday)
    *   **Comprovante de Pagamento:** ID `E18236120202611170513s108f56a00b` (Nu Pagamentos -> Dimona Silk E Malhas Ltda)
    *   **Lote Completo (Cenário 3 - 6 Peças):**
        1. Camiseta Oversized 220g (Preta - Tam G): Frente Cubista + Costas Selo AVA Branco 16cm
        2. T-Shirt Prime 180g (Branca - Tam G): Frente Coruja + Costas Selo AVA Preto 16cm
        3. Camiseta Estonada 30.1 (Cinza Chumbo - Tam GG): Frente Peito Siga Fazendo o Bem + Costas Pôster Siga Fazendo o Bem
        4. Camiseta Quality 30.1 (Vinho - Tam GG): Frente Cubista + Costas Selo AVA Preto 16cm
        5. Boné Prime (Preto - Fivela): Frente Selo AVA Branco Circular (1100px)
        6. Boné Americano (Branco - Snapback): Frente "Sem Limites AVA" Preto Orgânico
    *   **Documento Completo de Registro:** [`docs/Fornecedores/REGISTRO_PEDIDO_AMOSTRAS_DIMONA.md`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/REGISTRO_PEDIDO_AMOSTRAS_DIMONA.md)
*   **Status Reserva INK:** 2 camisetas cadastradas (Oversized e Algodão Peruano) e verificação de identidade/CIN protocolada com Sucesso, aguardando análise de compliance da Zoop.

*   **Migração Completa para a VPS Contabo (`31.220.102.2`) ✅:**
    *   **Banco de Dados PostgreSQL:** Instalamos e ativamos o PostgreSQL nativo na VPS. Criamos o banco `ava_vitoria_prod` e usuário `ava_vitoria_user` com a senha secreta do projeto.
    *   **Sincronização e Seed:** Rodamos o Prisma Migrations para criar a estrutura e semeamos o banco (`npx tsx prisma/seed.ts` via tsx) gerando o administrador padrão, Design System padrão, produtos, coleções e variantes.
    *   **Redefinição de Mídias:** Atualizamos as imagens dos produtos da coleção da vitrine para lerem a pasta local `/imagens/VITRINE/SemLimites/...` na VPS.
*   **Domínio e HTTPS (SSL) Ativados ✅:**
    *   O domínio `ava-vitoria.com.br` e o subdomínio `www.ava-vitoria.com.br` foram apontados no Registro.br para o IP da VPS (`31.220.102.2`).
    *   Instalamos o certificado SSL gratuito via **Certbot (Let's Encrypt)** na VPS, configurando o Nginx para forçar todo o tráfego a rodar sobre HTTPS de forma nativa e segura.
    *   **NEXTAUTH_URL:** A URL de segurança da sessão de login administrativa foi devidamente atualizada para o domínio seguro `https://www.ava-vitoria.com.br` no `.env` de produção.
*   **Automação e Atalho do Deploy ✅:**
    *   **Script de Deploy:** O script local [deploy.sh](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh) commita e dá push no GitHub, acessa a VPS via SSH (usando `sshpass` com a senha segura em `.env`), atualiza o código, instala pacotes, sincroniza o banco, builda o Next.js e reinicia o processo PM2 (`ava-vitoria`) recarregando as variáveis com `--update-env`.
    *   **Atalho de Área de Trabalho:** Criamos o atalho executável [Deploy-AVA.desktop](file:///home/artz/%C3%81rea%20de%20trabalho/Deploy-AVA.desktop) na Área de Trabalho com a logomarca da AVA Vitória. Ao clicar duas vezes, ele abre um terminal interativo executando todo o deploy e abrindo a página no Firefox ao final.
*   **Aprimoramento Visual & UX da Vitrine (Design Balenciaga & Inspeção Ativa) ✅:**
    *   **Espaçamento entre Colunas (24px):** Adicionado `gap: 24px` na vitrine de 3 colunas no [page.module.css](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/page.module.css), ajustando o enquadramento vertical dos cards 9:16 em telas de notebook (1366x768).
    *   **Eliminação de Poluição no Hover Passivo:** O simples passar de mouse não dispara mais setas nem escurecimentos. A navegação de scroll permanece 100% limpa e focada no catálogo.
    *   **Gatilho de Inspeção por 1º Clique:** O 1º clique no card ativa o modo de inspeção:
        1. Desenha a **borda preta marcada de 1px** contornando a célula inteira (imagem + nome + preço) com overlay `z-index: 99`.
        2. Exibe as **setas de navegação** e **bolinhas** do carrossel no card selecionado.
        3. Aplica a película de **Vidro Branco Leitoso** (`rgba(255, 255, 255, 0.78)` com `backdrop-filter: blur(16px)`) sobre os cards vizinhos.
    *   **Cobertura Perfeita dos 8 Vizinhos (`rowDiff <= 1`):** Refatorado a matriz no [ProductGrid.tsx](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductGrid.tsx) para cobrir com o vidro leitoso exatamente os 8 vizinhos do bloco 3x3 (3 acima, 2 na mesma linha, 3 abaixo), sem falhas quando a peça ativa está na extremidade (esquerda/direita).
*   **Aprimoramento de Tom de Cor & Design System (#FEFCF5) ✅:**
    *   **Fundo Off-White Marfim (`#FEFCF5`):** Alterado o fundo de todos os cards da vitrine ([ProductCard.module.css](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.module.css)), slots vazios de alinhamento e molduras da página de produto ([product-details.module.css](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/produtos/[slug]/product-details.module.css)) de `#FFFFFF` para `#FEFCF5`.
    *   **Fusão Perfeita de Imagens (`mix-blend-mode: multiply`):** Adicionada a propriedade `mix-blend-mode: multiply` nas imagens dos produtos e miniaturas do carrinho, fundindo o fundo branco nativo das fotos com o tom `#FEFCF5`.
*   **Correção de Navegação & Formulário de Contato ✅:**
    *   **Remoção de Header Duplicado:** Eliminados os cabeçalhos pretos locais das páginas `/contato` e `/sobre-nos`, centralizando toda a navegação no Header prateado global de `layout.tsx`.
    *   **Formulário de Contato de Alta Legibilidade:** O card de contato (`.formCard`) passou a ter fundo `#FEFCF5` com todos os campos, rótulos e botões em preto sólido (`#000000`) para 100% de contraste.
*   **Grid Unificado de Produto & Linhas Divisórias de 1px ✅:**
    *   **Estrutura `.unifiedGrid`:** Refatorada a página de detalhes para integrar Linha 1 (Foto + Detalhes) e Linhas 2+ (Fotos Adicionais) em uma matriz única com `gap: 1px` e fundo `rgba(0, 0, 0, 0.12)`, dividindo todas as células por uma única linha vertical e horizontal compartilhada de 1px sem vãos intermediários.
    *   **Respiro Simétrico em Relação ao Header:** Ajustado o container da página de produto para `padding: 65px 20px 40px 20px`, mantendo as margens de 20px e afastando o topo dos cards com equilíbrio visual da barra sticky do menu.
*   **Aprimoramento Mobile & Ícones da Interface (Sessão de Julho/2026) ✅:**
    *   **Hero Mobile em Formato Card (`CapaCelular.png`):** Configurada a exibição responsiva da imagem de capa [`CapaCelular.png`](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/public/imagens/CAPA/CapaCelular.png) (1080x1920) exclusivamente para telas de celular ($\le$ 768px), em uma moldura de card (`.heroCardMobile`) com fundo marfim `#FEFCF5`, borda sutil de 1px, `padding: 0` e `object-fit: cover` preenchendo o card de ponta a ponta sem barras internas.
    *   **Ícone de Sacola Instagram no Header:** Substituído o texto `"COMPRAS"` no [Header.tsx](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/Header.tsx) por um ícone vetorial SVG no estilo oficial do Instagram Shopping, alinhado centralizadamente com o menu hamburger no celular e badge de contagem no topo superior direito.
    *   **Ocultação Cirúrgica de Slots Vazios no Mobile:** Implementada a classe `.emptyGridItem` no [ProductCard.module.css](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductCard.module.css) e [ProductGrid.tsx](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/src/app/components/ProductGrid.tsx) com `display: none !important` no celular ($\le$ 768px). O catálogo de 13 peças agora encerra perfeitamente no último produto no celular (sem os 2 cards em branco gigantes que pareciam erro), preservando os slots de alinhamento em 3 colunas Balenciaga no desktop.
*   **Operação Print on Demand (PoD), Extração de Artes 300 DPI (`ALTA.ai`) & Migração para Dimona / Dropsimples (Sessão de Novembro/2026) ✅:**
    *   **Extração de Alta Resolução do Ilustrator (`ALTA.ai` — 130.45 MB):** Decodificado o stream PostScript privado `/AIPrivateData2` do arquivo [ALTA.ai](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/ReservaINK/Artes/ALTA.ai), extraindo a fotografia original sem perda (`3472 × 4647 px`, `300 DPI`), os 4 quadros vetoriais (`ESCORPIÃO`, `BICICLETA`, `SHARK ATTACK`, `CHAPA`), a assinatura `MOVIMENTO ava® SEM LIMITES` e o selo circular `PASSA A BOLA - ALTINHA ADDICT`.
    *   **Descarte da Reserva INK (Limitação Técnica de Costas):** Identificado na Central de Ajuda oficial da Reserva INK que a plataforma **não realiza impressão nas costas** (apenas na frente) e restringe cores de regata a preto e branco. O Genera solicitará o reembolso integral da assinatura (`R$ 80,00`) dentro do prazo legal de 7 dias (Art. 49 do CDC).
    *   **Pesquisa Comparativa (Dimona vs. Montink vs. Hotprinti) & Escolha da Dimona (`Dropsimples`):**
        *   Constatado que a fábrica por trás da Montink é a própria **Dimona** (e que a Hotprinti possui reputação ruim ~5.5 no Reclame Aqui e foca em DTF).
        *   Obtido e salvo o catálogo oficial de 49 páginas de custos de lojista do **Dropsimples da Dimona** em [Catalogo_Oficial_Dropsimples_Dimona.pdf](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Catalogo_Oficial_Dropsimples_Dimona.pdf) (isento de mensalidade fixa, ativado via conta Dimona em `camisadimona.com.br/conta/pedidos` $\rightarrow$ Avançado $\rightarrow$ Chave de API).
        *   **Regra de Qualidade Definida pelo Genera:** **DTF proibido em camisetas/regatas** (somente **Silk HD / DTG** direto na fibra) e permitido apenas nos **Bonés** (`Boné Americano` a `R$ 33,00` e `Boné Prime Trucker/Confort` a `R$ 72,90`).
        *   **Custos Oficiais Dropsimples em Silk HD (Frente + Costas, já somando o adicional de `+R$ 18,00` da 2ª estampa):**
            *   **T-Shirt Quality (100% Algodão Penteado 30.1, 165g — 12 cores):** `R$ 41,90` (1 estampa) | **`R$ 59,90` (Frente + Costas)**
            *   **Regata Masculina Quality (100% Algodão Penteado 30.1, 165g):** `R$ 41,90` (1 estampa) | **`R$ 59,90` (Frente + Costas)**
            *   **T-Shirt PRIME (100% Algodão Penteado 26.1, 180g, acabamento lixado "Pele de Pêssego" — 9 cores incl. Offwhite/Branco/Preto):** `R$ 49,90` (1 estampa) | **`R$ 67,90` (Frente + Costas)** *(Substitui com vantagem a linha Pima, pois a Pima da Dimona leva 3% elastano e usa DTF).*
            *   **T-Shirt Estonada (100% Algodão Penteado 30.1, 170g, não encolhe):** `R$ 55,00` (1 estampa) | **`R$ 73,00` (Frente + Costas)**
            *   **T-Shirt Oversized (100% Algodão Premium 20.1, 220g pesada):** `R$ 83,90` (1 estampa) | **`R$ 101,90` (Frente + Costas)**
    *   **Gabaritos Finais Padronizados para o Studio 3D da Dimona (`3435 × 4680 px`, `300 DPI`, Zero Margem / Encaixe Automático no Tracejado):**
        *   [Dimona_Frente_Arte_FundoEscuro_SemMargem_300dpi.png](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Dimona_Frente_Arte_FundoEscuro_SemMargem_300dpi.png) (Selo pré-posicionado no limite superior direito do tracejado para peças escuras)
        *   [Dimona_Frente_Arte_FundoClaro_SemMargem_300dpi.png](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Dimona_Frente_Arte_FundoClaro_SemMargem_300dpi.png) (Selo pré-posicionado no limite superior direito do tracejado para peças claras)
        *   [Dimona_Costas_Arte_FundoEscuro_SemMargem_300dpi.png](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Dimona_Costas_Arte_FundoEscuro_SemMargem_300dpi.png) (Pôster costas ocupando 100% da área útil para peças escuras)
        *   [Dimona_Costas_Arte_FundoClaro_SemMargem_300dpi.png](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Dimona_Costas_Arte_FundoClaro_SemMargem_300dpi.png) (Pôster costas ocupando 100% da área útil para peças claras)
        *   [Dimona_Selo_Bola_FundoEscuro_SemMargem_300dpi.png](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Dimona_Selo_Bola_FundoEscuro_SemMargem_300dpi.png) & [Dimona_Selo_Bola_FundoClaro_SemMargem_300dpi.png](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/Fornecedores/Dimona/Dimona_Selo_Bola_FundoClaro_SemMargem_300dpi.png) (Selo isolado `2400 × 2400 px` para aplicação em Bonés)
*   **Refatoração da Biblioteca de Mídias & Grid Uniforme de 9 Colunas ✅:**
    *   **Barra Superior Unificada:** Eliminado o select redundante de uploads; agora a **Coleção Ativa** comanda a exibição e os uploads diretamente.
    *   **Grid de 9 Colunas Balenciaga:** Ajustado o grid com `minmax(0, 1fr)` e `min-width: 0`, garantindo 9 cards de tamanho 100% uniforme por linha, sem cortes na lateral direita.
    *   **Lupa de Inspeção por Clique (Lightbox):** Adicionado botão de zoom discreto no topo de cada card que abre a imagem em tamanho original via modal, sem disparar ao simples passar de mouse (`hover`).
*   **Ocultação do Header da Loja no Painel Administrativo (`/admin`) ✅:**
    *   O cabeçalho público da loja (logo da AVA e menu Loja/Sobre Nós/Contato/Sacola) agora é omitido em todas as rotas `/admin/*`.
*   **Remoção de Duplicidade da Portaria da Loja ✅:**
    *   O `<SiteLockControl />` foi retirado de *Projetos & Coleções* (`/admin`) e mantido exclusivamente em *Design System* (`/admin/design-system`).
*   **Chaveador Dinâmico de Coleção Ativa na Vitrine Oficial ✅:**
    *   Implementado mecanismo via `site_settings` para selecionar qual coleção aparece na Home (`/`), com botão **`[⚡ Publicar Coleção na Vitrine]`** e badge **`★ Vitrine Ativa da Loja`** no `/admin` e no `/admin/grid-manager`.
    *   Corrigido o card recém-criado (`+ Tipo 1`): agora nasce como um **card vazio real** (retângulo off-white `#FEFCF5`) sem carregar foto antiga hardcoded.
*   **Adequação de Mídias Balenciaga para a Coleção "Ava Nova Era" (Proporção 9:16) ✅:**
    *   Recortadas proporcionalmente as 6 fotos quadradas de modelos da pasta `public/imagens/VITRINE/Coleção_AvaNovaEra/` para proporção exata **9:16** (`393 × 700 px`), centralizadas e prontas para o Lookbook.
*   **Plano Mestre dos 8 Departamentos, Limpeza Estrutural & Pasta de Reunião Societária (Sessão de 15/Novembro/2026) ✅:**
    *   **Higienização Completa do Repositório:** Removidos arquivos legados e obsoletos da raiz, de `docs/` (antigo VTON, tarefas antigas `TASKS/` e `DONE/`, `GuiaPrompts`) e os 27 scripts temporários de `scripts/` (preservando exclusivamente [scripts/deploy.sh](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/scripts/deploy.sh) e mantendo a pasta `public/` 100% intacta). Deploy realizado e validado em produção pelo Genera sem nenhuma perda.
    *   **Dossiê Executivo para os Sócios (`docs/REUNIAO/`):**
        *   [INDEX.md](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/INDEX.md): Pauta executiva da reunião societária.
        *   [01_ESTRATEGIA_EU_TENHO_CUPOM_E_INAUGURACAO.md](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/01_ESTRATEGIA_EU_TENHO_CUPOM_E_INAUGURACAO.md): Estratégia condicional de inauguração em **01/Dezembro** com a Nova Coleção PoD na vitrine principal, postagem no Instagram em **Trios 3x3 (Padrão Balenciaga)** e Campanha Viral **`"EU TENHO CUPOM!"`** com **Senha Única Prefixada (`1...` = 10% a `5...` = 50% OFF)** para escoar o estoque físico atual em uma Vitrine Secreta.
        *   [02_CHECKLIST_DOCUMENTACAO_BLING_E_10_CANAIS.md](file:///home/artz/Documentos/Antigravity/Ava-Vitoria/docs/REUNIAO/02_CHECKLIST_DOCUMENTACAO_BLING_E_10_CANAIS.md): Diagnóstico MEI vs. LTDA (Simples Nacional) e relação de 14 documentos fiscais, bancários e digitais para integrar o Bling ERP e os 10 Canais de Venda.

---

## 2. 🖥️ Informações do Ambiente de Produção & Acesso Societário

*   **URL da Loja:** `https://www.ava-vitoria.com.br` (em breve transição para `https://www.avasemlimites.com.br`)
*   **URL do Painel Admin:** `https://www.ava-vitoria.com.br/admin`
*   **URL de Assinaturas & Custos:** `https://www.ava-vitoria.com.br/admin/financeiro/assinaturas`
*   **Feed Meta Commerce (Instagram Shopping):** `https://www.ava-vitoria.com.br/api/catalog/meta`
*   **Credenciais Societárias Individuais (Auto-provisionadas no DB):**
    *   **Armando:** `armando` | senha inicial: `admin123`
    *   **Flávio:** `flavio` | senha inicial: `admin123`
    *   **Tripoint:** `tripoint` | senha inicial: `admin123`
    *   **Gustavo:** `gustavo` | senha inicial: `admin123`
    *   **Admin Master:** `admin` | senha inicial: `admin123`
    *   *Nota:* Cada sócio pode alterar sua própria senha clicando em `🔑 Senha` no cabeçalho do painel.
*   **Banco de Dados na VPS:** `postgresql://ava_vitoria_user:AvaVitoriaSecretPass!@localhost:5432/ava_vitoria_prod?schema=public`
*   **Next.js PM2 Process Name:** `ava-vitoria` (porta 3000)

---

## 3. Próximos Passos Imediatos & Backlog Agendado

1.  **🔧 Correções Gerais & Bateria de Testes no Painel Admin (Prioridade Imediata):**
    *   Executar as correções pontuais levantadas pelo Genera antes do início da bateria completa de testes funcionais no Painel (`/admin`).
    *   Simular os **4 Sócios Conectados Concomitantemente** (`armando`, `flavio`, `tripoint`, `gustavo` com senha `admin123`) e validar a Sala de Reuniões (`🟢 CONECTADOS (4/4)`), criação de pautas travadas e envio de documentos.
2.  **📦 Backlog Agendado — Resíduo Técnico da `Star-Ink` (Trazer no Momento Oportuno):**
    *   **[ ] 2.1. Conector OAuth 2.0 do Bling ERP API v3 (`/api/auth/bling/authorize` & `/api/auth/bling/callback`):**
        *   *Origem pronta:* `/home/artz/Documentos/Antigravity/Star-Ink/src/app/api/auth/bling/`.
        *   *Quando trazer:* No momento em que formos realizar a integração oficial com a conta do Bling ERP da AVA.
    *   **[ ] 2.2. Páginas Legais Públicas Obrigatórias p/ Meta Ads & Google Shopping (`/politica-de-privacidade`, `/politica-de-devolucao`, `/termos-e-condicoes`, `/duvidas-frequentes`):**
        *   *Origem pronta:* `/home/artz/Documentos/Antigravity/Star-Ink/src/app/politica-de-privacidade`, `politica-de-devolucao`, `termos-e-condicoes`, `duvidas-frequentes`.
        *   *Quando trazer:* Antes da submissão da Sacolinha do Instagram (Meta Commerce) e Google Merchant Center.
    *   **[ ] 2.3. Endpoints de Chat Ao Vivo do `Dr. Lex` (`/api/dr-lex/chat`) e `Concierge IA` (`/api/concierge/chat`) + Tríade de Contexto (`src/lib/brandContext.ts`):**
        *   *Origem pronta:* `/home/artz/Documentos/Antigravity/Star-Ink/src/app/api/dr-lex/chat/route.ts`, `src/app/api/concierge/chat/route.ts` e `src/lib/brandContext.ts`.
3.  **🚚 Rastreio do Pedido de Amostras Dimona (`#755-460-927` — Já na Filial Vitória/ES):**
    *   Acompanhar a última milha da **J&T Express** pela nova Torre Logística em **`/admin/atendimento`** (pacote chegou à filial Vitória/ES em `24/11 às 15:45`, com previsão oficial de entrega até `27/11/2026`).
4.  **👑 Acompanhamento da Parceria Fábrica King (`docs/KING/`):**
    *   Monitorar o retorno da mensagem enviada no WhatsApp (`11 95360-5184` - Anderson/Adriane) para iniciar a PoC do **King Connect Gateway**.
5.  **Reuniões Presenciais com os Sócios & Fornecedores PoD:**
    *   **Tripoint:** Apresentar a Matriz Canônica de 26 Chaves e o Compilador *Prompt to Image* em `/admin/atelier`.
    *   **Flávio (Financeiro & Jurídico):** Módulo de Assinaturas e ressarcimento dos R$ 209,33/mês adiantados por Armando.
    *   **Gustavo (SAC & Marketing de Vendas):** Apresentar a Torre Logística J&T/Intelipost em `/admin/atendimento` e solicitar o estorno Reserva INK (R$ 159,00 — CDC Art. 49).
    *   Homologar CNPJ/IE no canal B2B da Dimona para destravar tabela de atacado (R$ 38 a R$ 58).
---

## 🏛️ ESTILIZAÇÃO CANÔNICA DO COCKPIT ADMIN (APROVADA PELO GENERA ARMANDO — 25/11/2026) ✅

*   **Identidade Visual "Galeria Minimalista / Subtração Brutalista":**
    *   **Fundo Root da Página (`.adminLayout`):**
        *   Mantido o gradiente metálico prateado acetinado original do site:
        *   `background: linear-gradient(180deg, #E2E2E4 0%, #C0C0C5 100%);`
    *   **Cards "Containers" (Bandejas Arquitetônicas Lado-a-Lado):**
        *   Cor calibrada para um **cinza claro luminoso (`#EEEEF2`)**, visivelmente mais claro e brilhante que o prata de fundo (`#E2E2E4`), criando profundidade e elevação arquitetônica:
        *   `.headerRow1Card`: Container superior que abriga a logo, botões executivos e presença dos sócios.
        *   `.headerRow2Card`: Container do menu que abriga os botões dos 8 departamentos + Diretoria.
        *   `.executiveCommandStrip`: Container da Diretoria Executiva que abriga o botão `[CONVOCAR REUNIÃO / NOVA PAUTA]`.
        *   `.deptsPanel`: Container dos 8 Departamentos Operacionais.
        *   `.decisionQueueSection` e `.agentsPanel`: Containers de deliberações e telemetria.
        *   `.deptModuleHeader` e `.moduleCard`: Containers de módulos e seções internas.
        *   Barras de navegação por abas em Produção, Atendimento (SAC), Atelier e Assinaturas.
    *   **Cards e Botões Internos (Elementos Flutuantes):**
        *   Cor de Fundo: **Branco Puro (`#FFFFFF`)**.
        *   Borda Canônica: **`1px solid #000000` (Preto Sólido de 1px)**, replicando exatamente a estética aclamada da tela de bloqueio (`SiteLockGate`).
        *   Aplicado em: Todos os 8 cards de departamentos (`.deptCard`), botões do menu (`.deptNavLink`), botões de ação do topo (`.actionCardBtn`, `.executiveHeaderBtn`, `.storeLink`), chips de presença (`.connectedPartnersCard`, `.partnerPresencePill`), cards de decisão (`.decisionCard`), crachás dos 23 agentes (`.agentBadge`) e sub-cards de métricas em todas as 8 páginas departamentais.
    *   **Limpezas de Layout Aprovadas:**
        *   Removida a telemetria redundante do card da Diretoria Executiva (já acessível via botão `🤖 AGENTES`).
        *   Removida a duplicidade de presença dos 4 sócios (mantida apenas na barra do topo).
        *   Logo `SEM LIMITES PRETO` recortada de dead-padding transparente (`LOGO_SEM_LIMITES_PRETO_TRIMMED.png`) e dimensionada em `101x44px`.
    *   **Build de Produção:** Next.js Turbopack (`npm run build`) e checagem de tipos (`npx tsc --noEmit`) 100% aprovados com 0 erros.

---

## 2. Próximos Passos Imediatos (Para a Próxima Sessão)

1.  **🧪 Realizar Testes Integrados no Painel Admin (`/admin`):**
    *   Testar fluxos de ponta a ponta: navegação pelos 8 departamentos, simulações de DRE, geração de prompt-to-image no Atelier, alteração de pautas e chamadas de API.
2.  **⚡ Integração com o Bling ERP v3 (Transplante da Star-Ink):**
    *   Conectar o hub fiscal, espelhamento de pedidos e controle de estoque centralizado aproveitando toda a base já desenhada e validada na Star-Ink.
3.  **🚚 Monitoramento da Última Milha do Pedido Dimona (`#755-460-927`):**
    *   Acompanhar a chegada física das 6 amostras na filial da J&T Express em Vitória/ES via `/admin/atendimento` (previsão oficial de entrega: 27/11/2026).
4.  **👑 Acompanhamento da Parceria Fábrica King (`docs/KING/`):**
    *   Aguardar retorno do Anderson e Adriane pelo WhatsApp para dar início ao King Connect Gateway.
