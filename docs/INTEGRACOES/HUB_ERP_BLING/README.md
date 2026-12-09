# ⚡ HUB CENTRAL ERP — BLING ERP v3 (AVA Sem Limites)

**Status da Integração:** 🟢 **CONECTADO EM PRODUÇÃO (`https://avasemlimites.com.br` · OAuth 2.0 + Auto-Refresh)**  
**Última Atualização:** 08/12/2026

**Divisão Societária & Fronteira Operacional (Homologada):**
* **Depto 03 · Arquitetura & TI (Armando / Genera):** Conexão técnica OAuth 2.0, manutenção de tokens no PostgreSQL e saúde da API v3 (`/admin/engenharia`).
* **Depto 02 · Financeiro, Fiscal & ERP (Flávio):** Operação fiscal diária — fila de pedidos aguardando nota, emissão de **NF-e Modelo 55**, DANFE/XML, **DAS MEI** e contabilidade (`/admin/financeiro`).
* **Depto 04 · Produção & Fornecedores (Armando / Genera):** Consome o status fiscal ao vivo na Esteira e dispara os pedidos pagos + NF-e para a fábrica **Dimona Dropsimples** (`/admin/producao`).
* **Depto 05 · SAC (Gustavo):** Utiliza a **Logística Reversa** nativa do Bling para trocas e devoluções (Art. 49 CDC).

---

## 🎯 1. O Papel Estratégico do Bling no Modelo AVA

O Bling é o **Motor Fiscal, Tributário e de Marketplaces (Hub Central)** que elimina toda a burocracia manual do e-commerce Print-on-Demand:

```text
[ Vitrine avasemlimites.com.br ] ──▶ [ Mercado Pago Checkout Pro (PIX / Cartão) ]
                                                    │ (Webhook approved)
                                                    ▼
                                    [ Esteira AVA: 1_AGUARDANDO_NFE ]
                                                    │
                       ┌────────────────────────────┴────────────────────────────┐
                       ▼                                                         ▼
       [ Depto 02 · Financeiro (Flávio) ]                       [ Depto 04 · Produção (Armando) ]
        Emite NF-e 55 via Bling API v3                           Recebe NF-e e dispara Dimona PoD
        (CPF + CEP + NCM 6109.10.00 auto)                        (POST /api/v2/order · 300 DPI)
```

---

## 🔑 2. Dados Fiscais & Credenciais da Integração

| Parâmetro | Detalhes |
| :--- | :--- |
| **Plataforma** | Bling ERP (Locaweb Company) — Plano de Entrada: **Cobalto** (30 dias grátis · até 200 pedidos/mês) |
| **Painel de Acesso** | [https://www.bling.com.br](https://www.bling.com.br) |
| **Aplicativo Privado OAuth 2.0** | `AvaSemLimites` (Logo oficial SVG `LOGO-SEM-LIMITES-PRETO.svg`) |
| **Empresa Emitente (Fase MEI)** | `55.197.681 GUSTAVO HAUEISEN ZIMERER PERPETUO` · Nome Fantasia: **AVA Sem Limites** |
| **CNPJ / IE / CNAE** | CNPJ `55.197.681/0001-11` · IE `084432438` (Vitória/ES) · CNAE `4781400` (Vestuário) |
| **Regime Tributário** | **MEI (`CRT 4`)** · `CSOSN 102` · `NCM 6109.10.00` (Camisetas de algodão) |
| **Certificado Digital** | **e-CNPJ A1 (`.pfx`)** instalado no Bling *(renovação agendada com Certificavix para dez/2027)* |
| **Redirect URI Produção** | `https://avasemlimites.com.br/api/bling/callback` |
| **Segurança de Segredos** | `BLING_CLIENT_ID` e `BLING_CLIENT_SECRET` **NUNCA** entram no Git — ficam no `.env` local e são injetados na VPS via SSH por `scripts/deploy.sh`. |

---

## 📡 3. Arquitetura Técnica Implementada na AVA (API v3)

* **Documentação Oficial:** [https://developer.bling.com.br](https://developer.bling.com.br)
* **Base URL API v3:** `https://api.bling.com.br/Api/v3`
* **Escopos Autorizados:** `Clientes e Fornecedores` (+ Gerenciar Contatos), `Notas Fiscais` (+ Emissão de NF-e), `Pedidos de Venda` (+ Gerenciar Pedidos de Venda) e `Produtos` (+ Gerenciar Produtos).
* **Arquivos na Plataforma AVA:**
  * [`src/lib/blingClient.ts`](../../../src/lib/blingClient.ts): OAuth 2.0, armazenamento de tokens no PostgreSQL (`SiteSettings: ava_bling_oauth_v3`), renovação automática (`refresh_token` com margem de 5 min), retry em `401` e métodos `/empresas/me/dados-basicos` e `/nfe`.
  * [`src/app/api/bling/auth/route.ts`](../../../src/app/api/bling/auth/route.ts): Status, início do fluxo OAuth 2.0, teste ao vivo da API v3 e desconexão.
  * [`src/app/api/bling/callback/route.ts`](../../../src/app/api/bling/callback/route.ts): Callback público pós-autorização gravando tokens e validando razão social/CNPJ.
  * [`src/app/api/bling/nfe/route.ts`](../../../src/app/api/bling/nfe/route.ts): Listagem de NF-es reais, criação de rascunho ou transmissão SEFAZ-ES puxando automaticamente **CPF, telefone e endereço** salvos no checkout (`ava_order_meta_v1`).

---

## 🗂️ 4. Recursos Nativos do Bling (Referência Visual em `./Menu_Bling/`)

Os 5 prints salvos em [`./Menu_Bling/`](./Menu_Bling/) registram os recursos nativos do Bling que **a AVA delega ao ERP** para evitar retrabalho e manter o código enxuto:

1. **Financeiro (`DAS MEI` & `Espaço meu contador`):** Emissão e controle mensal da guia **DAS MEI** direto no Bling + exportação de XMLs para contabilidade futura (fase Ltda).
2. **Vendas & Logística (`Notas fiscais de saída` & `Logística reversa`):** Emissão de NF-e 55 e geração de códigos de **Logística Reversa** para trocas/devoluções do `Depto 05 · SAC`.
3. **Meu Negócio (`Margem por Pedido`, `Margem por SKU`, `Venda por Canal 24 meses`):** Inteligência pronta para quando plugarmos **Shopee, Mercado Livre e Amazon** no hub.
4. **Estoque (`Notas fiscais de entrada`):** Arquivamento fiscal das notas de compra recebidas da fábrica **Dimona**.

---

## ⚖️ 5. Inteligência Fiscal: Reforma Tributária do Consumo (RTC — LC 214/2025 · CBS & IBS)

Referência técnica auditada: [`ReceitaFederal/calculadora-rtc-simples-nacional`](https://github.com/ReceitaFederal/calculadora-rtc-simples-nacional) (v1.0.2 / Release 15).

1. **Delegação do Motor Java ao Bling ERP (Zero Overhead na VPS Contabo):**
   * O motor oficial da Receita Federal (Java 25 + Spring Boot 4.1.2 + SQLite) é voltado aos provedores de ERP/emissores de DFe. Na arquitetura da AVA, o **Bling ERP v3** processa nativamente o grupo XML `<IBSCBS>` da NF-e Modelo 55, mantendo nossa VPS Contabo 100% enxuta sem necessidade de rodar uma JVM local.
2. **Vínculo Obrigatório `NCM × cClassTrib` (Prevenção do Erro `REG-011`):**
   * Na parametrização de natureza de operação para 2027 no Bling ERP, o NCM padrão de vestuário (`6109.10.00` — camisetas e regatas de malha de algodão) deve estar vinculado ao código **`cClassTrib`** e **`CST`** de IBS/CBS correspondentes, evitando rejeição HTTP 422 / `REG-011` (*"NCM não vinculada à Classificação Tributária"*).
3. **Estratégia Híbrida Simples Nacional (B2C vs. B2B):**
   * **Varejo B2C (Loja Oficial + Marketplaces):** Recolhimento de CBS e IBS **por dentro do DAS** (Anexo I do Simples Nacional com alíquota reduzida).
   * **Contratos Corporativos B2B:** A LC 214/2025 permite avaliar a opção pelo **regime regular de IBS/CBS** quando uma grande empresa compradora exigir destaque e transferência de **crédito tributário integral** na NF-e.
4. **Simulador Oficial RTC no Bling (Validado em Dez/2026):**
   * O Bling já disponibilizou em **`Vendas ➔ Notas fiscais de saída`** a chave **`Simular com dados da Reforma Tributária`** (ambiente de homologação para Simples Nacional e MEI), calculando automaticamente **IBS e CBS** sem afetar o faturamento real — confirmando que a AVA não precisa manter motor fiscal próprio na VPS Contabo.
