"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./AtendimentoSection.module.css";

type TabId = "duvidas" | "trocas" | "politicas";

interface Message {
  sender: "bot" | "user";
  text: string;
}

const RESPOSTAS_RAPIDAS: Record<string, string> = {
  tamanhos:
    "Nossas camisetas são feitas em algodão penteado de alta gramatura: a linha Estonada tem lavagem especial pré-encolhida (não encolhe ao lavar), a Prime 180g tem toque macio e caimento reto, e a Oversized 220g tem modelagem mais larga. Em caso de dúvida entre dois tamanhos, escolha o maior.",
  prazos:
    "Cada peça é estampada sob demanda em alta definição. O prazo de produção e conferência é de 3 a 5 dias úteis, somado ao prazo de entrega dos Correios ou transportadora para o seu CEP.",
  trocas:
    "Você tem até 7 dias corridos após o recebimento para solicitar troca ou devolução sem custo (Art. 49 do Código de Defesa do Consumidor). Para defeitos de costura ou estampa, a garantia é de 90 dias. Basta preencher a aba 'Trocas e Devoluções' aqui ao lado.",
  lavagem:
    "Lave a camiseta do avesso, com água fria e sabão neutro. Não use alvejante, seque à sombra e nunca passe o ferro diretamente sobre a estampa.",
  rastreio:
    "Você pode acompanhar a produção e a entrega do seu pedido na página Rastrear Pedido usando apenas o número do pedido e o seu CPF.",
};

export default function AtendimentoSection({ showTabs = false }: { showTabs?: boolean }) {
  const [activeTab, setActiveTab] = useState<TabId>("duvidas");

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: "bot",
      text: "Olá! Como podemos ajudar você hoje?",
    },
  ]);
  const [inputText, setInputText] = useState("");

  const [trocaForm, setTrocaForm] = useState({
    nome: "",
    email: "",
    pedido: "",
    tipo: "TAMANHO",
    motivo: "",
  });
  const [trocaEnviada, setTrocaEnviada] = useState(false);

  // Permite abrir diretamente na aba certa via ?aba=trocas ou ?aba=politicas (ex.: links do Footer)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const aba = params.get("aba");
    if (aba === "trocas" || aba === "politicas" || aba === "duvidas") {
      setActiveTab(aba);
    }
  }, []);

  const handleSendMessage = (textToSend?: string) => {
    const text = (textToSend ?? inputText).trim();
    if (!text) return;

    setMessages((prev) => [...prev, { sender: "user", text }]);
    if (!textToSend) setInputText("");

    setTimeout(() => {
      const lower = text.toLowerCase();
      let reply =
        "Recebemos sua mensagem! Para atendimento direto com nossa equipe, envie seu pedido ou dúvida para contato@avasemlimites.com.br ou use a página Fale Conosco.";

      if (
        lower.includes("tamanho") ||
        lower.includes("medida") ||
        lower.includes("tecido") ||
        lower.includes("modelagem") ||
        lower.includes("estonada")
      ) {
        reply = RESPOSTAS_RAPIDAS.tamanhos;
      } else if (
        lower.includes("rastreio") ||
        lower.includes("rastrear") ||
        lower.includes("codigo") ||
        lower.includes("código")
      ) {
        reply = RESPOSTAS_RAPIDAS.rastreio;
      } else if (
        lower.includes("prazo") ||
        lower.includes("entrega") ||
        lower.includes("frete") ||
        lower.includes("demora") ||
        lower.includes("envio")
      ) {
        reply = RESPOSTAS_RAPIDAS.prazos;
      } else if (
        lower.includes("troca") ||
        lower.includes("devol") ||
        lower.includes("garantia") ||
        lower.includes("defeito") ||
        lower.includes("reembolso")
      ) {
        reply = RESPOSTAS_RAPIDAS.trocas;
      } else if (
        lower.includes("lavar") ||
        lower.includes("lavagem") ||
        lower.includes("cuidar") ||
        lower.includes("passar")
      ) {
        reply = RESPOSTAS_RAPIDAS.lavagem;
      }

      setMessages((prev) => [...prev, { sender: "bot", text: reply }]);
    }, 350);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage();
  };

  const handleTrocaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTrocaEnviada(true);
  };

  return (
    <section id="atendimento" className={styles.section} aria-label="Atendimento ao Cliente">
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 className={styles.title}>Atendimento ao Cliente</h2>
          <p className={styles.subtitle}>
            Precisa de ajuda com seu pedido, troca ou dúvida? Resolva de forma simples e direta.
          </p>
        </div>

        {showTabs && (
          <div className={styles.tabs} role="tablist" aria-label="Opções de atendimento">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "duvidas"}
              onClick={() => setActiveTab("duvidas")}
              className={`${styles.tabBtn} ${activeTab === "duvidas" ? styles.tabBtnActive : ""}`}
            >
              Tirar Dúvidas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "trocas"}
              onClick={() => setActiveTab("trocas")}
              className={`${styles.tabBtn} ${activeTab === "trocas" ? styles.tabBtnActive : ""}`}
            >
              Trocas e Devoluções
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "politicas"}
              onClick={() => setActiveTab("politicas")}
              className={`${styles.tabBtn} ${activeTab === "politicas" ? styles.tabBtnActive : ""}`}
            >
              Políticas e Prazos
            </button>
          </div>
        )}

        <div className={styles.card}>
          {activeTab === "duvidas" && (
            <div className={styles.chatBox}>
              <div className={styles.messagesList}>
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`${styles.msg} ${m.sender === "bot" ? styles.msgBot : styles.msgUser}`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>

              <div className={styles.quickRow}>
                <button
                  type="button"
                  onClick={() => handleSendMessage("Como são os tamanhos e tecidos?")}
                  className={styles.quickBtn}
                >
                  Tamanhos e tecidos
                </button>
                <button
                  type="button"
                  onClick={() => handleSendMessage("Qual o prazo de entrega?")}
                  className={styles.quickBtn}
                >
                  Prazo de entrega
                </button>
                <button
                  type="button"
                  onClick={() => handleSendMessage("Como funciona a troca ou devolução?")}
                  className={styles.quickBtn}
                >
                  Como trocar
                </button>
                <button
                  type="button"
                  onClick={() => handleSendMessage("Como devo lavar minha camiseta?")}
                  className={styles.quickBtn}
                >
                  Cuidados na lavagem
                </button>
                <Link href="/rastreio" className={styles.quickLink}>
                  Rastrear pedido →
                </Link>
              </div>

              <form onSubmit={handleChatSubmit} className={styles.chatForm}>
                <input
                  type="text"
                  placeholder="Sua dúvida aqui..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className={styles.chatInput}
                  aria-label="Sua dúvida aqui"
                />
                <button type="submit" className={styles.primaryBtn}>
                  Enviar
                </button>
              </form>
            </div>
          )}

          {activeTab === "trocas" && (
            <div>
              {trocaEnviada ? (
                <div className={styles.successBox}>
                  <h3 className={styles.successTitle}>Solicitação Recebida</h3>
                  <p className={styles.successText}>
                    Recebemos seu pedido de troca ou devolução. Em até 24 horas úteis enviaremos
                    para o seu e-mail o código de postagem reversa sem custo e as instruções simples
                    de envio.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTrocaEnviada(false);
                      setTrocaForm({ nome: "", email: "", pedido: "", tipo: "TAMANHO", motivo: "" });
                    }}
                    className={styles.primaryBtn}
                  >
                    Nova Solicitação
                  </button>
                </div>
              ) : (
                <form onSubmit={handleTrocaSubmit}>
                  <div className={styles.formGrid}>
                    <div className={styles.field}>
                      <label htmlFor="troca-nome" className={styles.label}>
                        Nome completo
                      </label>
                      <input
                        id="troca-nome"
                        type="text"
                        required
                        value={trocaForm.nome}
                        onChange={(e) => setTrocaForm({ ...trocaForm, nome: e.target.value })}
                        className={styles.input}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="troca-email" className={styles.label}>
                        E-mail usado na compra
                      </label>
                      <input
                        id="troca-email"
                        type="email"
                        required
                        value={trocaForm.email}
                        onChange={(e) => setTrocaForm({ ...trocaForm, email: e.target.value })}
                        className={styles.input}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="troca-pedido" className={styles.label}>
                        Número do pedido ou CPF
                      </label>
                      <input
                        id="troca-pedido"
                        type="text"
                        required
                        placeholder="Ex.: AVA-1042 ou seu CPF"
                        value={trocaForm.pedido}
                        onChange={(e) => setTrocaForm({ ...trocaForm, pedido: e.target.value })}
                        className={styles.input}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="troca-tipo" className={styles.label}>
                        O que você precisa?
                      </label>
                      <select
                        id="troca-tipo"
                        value={trocaForm.tipo}
                        onChange={(e) => setTrocaForm({ ...trocaForm, tipo: e.target.value })}
                        className={styles.select}
                      >
                        <option value="TAMANHO">Trocar por outro tamanho</option>
                        <option value="ARREPENDIMENTO">Devolver e receber estorno (até 7 dias)</option>
                        <option value="DEFEITO">Peça com defeito (garantia de 90 dias)</option>
                      </select>
                    </div>

                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label htmlFor="troca-motivo" className={styles.label}>
                        Conte rapidamente o que aconteceu
                      </label>
                      <textarea
                        id="troca-motivo"
                        rows={4}
                        required
                        placeholder="Informe o tamanho desejado ou descreva o problema..."
                        value={trocaForm.motivo}
                        onChange={(e) => setTrocaForm({ ...trocaForm, motivo: e.target.value })}
                        className={styles.textarea}
                      />
                    </div>
                  </div>

                  <div className={styles.formActions}>
                    <button type="submit" className={styles.primaryBtn}>
                      Enviar Solicitação
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === "politicas" && (
            <div>
              <div className={styles.policiesList}>
                <div className={styles.policyBlock}>
                  <h3 className={styles.policyTitle}>Troca ou Devolução (7 Dias)</h3>
                  <p className={styles.policyText}>
                    Você pode devolver ou trocar sua compra em até 7 dias corridos após o
                    recebimento, sem custos, conforme o Art. 49 do Código de Defesa do Consumidor.
                  </p>
                </div>

                <div className={styles.policyBlock}>
                  <h3 className={styles.policyTitle}>Garantia de Fábrica (90 Dias)</h3>
                  <p className={styles.policyText}>
                    Todas as peças têm garantia legal de 90 dias contra defeitos de costura, malha
                    ou estampa, com reposição rápida pela nossa equipe.
                  </p>
                </div>

                <div className={styles.policyBlock}>
                  <h3 className={styles.policyTitle}>Produção e Prazo de Envio</h3>
                  <p className={styles.policyText}>
                    Cada camiseta é produzida sob demanda em alta definição em 3 a 5 dias úteis,
                    mais o prazo de transporte informado no fechamento do pedido.
                  </p>
                </div>

                <div className={styles.policyBlock}>
                  <h3 className={styles.policyTitle}>Privacidade e Seus Dados (LGPD)</h3>
                  <p className={styles.policyText}>
                    Seus dados são usados exclusivamente para processar o pedido, emitir nota fiscal
                    e entregar sua compra, em conformidade com a Lei nº 13.709/2018 (LGPD).
                  </p>
                </div>
              </div>

              <div className={styles.directHelpBar}>
                <span>
                  Precisa falar diretamente conosco? Escreva para{" "}
                  <a href="mailto:contato@avasemlimites.com.br" className={styles.directLink}>
                    contato@avasemlimites.com.br
                  </a>
                </span>
                <Link href="/rastreio" className={styles.directLink}>
                  Acompanhar meu pedido →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
