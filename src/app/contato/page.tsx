"use client";

import React, { useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";

const ASSUNTOS = ["Pedido", "Dúvida", "Parceria", "Outros"] as const;

export default function Contato() {
  const [assunto, setAssunto] = useState<string>("Pedido");
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    telefone: "",
    mensagem: "",
  });
  const [status, setStatus] = useState<"idle" | "sending" | "success">("idle");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");

    setTimeout(() => {
      setStatus("success");
      setFormData({ nome: "", email: "", telefone: "", mensagem: "" });
    }, 800);
  };

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.header}>
          <h1 className={styles.title}>Contato</h1>
        </div>

        <div className={styles.gridWrapper}>
          <div className={styles.grid}>
            {/* Coluna Esquerda: Canais Diretos */}
            <aside className={styles.infoCol}>
              <div className={styles.infoList}>
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>E-mail</span>
                  <a href="mailto:contato@avasemlimites.com.br" className={styles.infoLink}>
                    contato@avasemlimites.com.br
                  </a>
                </div>

                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Localização</span>
                  <span className={styles.infoValue}>Vitória | Espírito Santo | Brasil</span>
                </div>

                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Social</span>
                  <a
                    href="https://instagram.com/avasemlimites"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.infoLink}
                  >
                    @avasemlimites
                  </a>
                </div>
              </div>

              <div className={styles.quickShortcuts}>
                <Link href="/rastreio" className={styles.shortcutBtn}>
                  Rastrear Pedido
                </Link>
                <Link href="/atendimento?aba=trocas" className={styles.shortcutBtn}>
                  Trocas e Devoluções
                </Link>
              </div>
            </aside>

            {/* Coluna Direita: Formulário Editorial */}
            <section className={styles.formCol} aria-label="Formulário de contato">
              {status === "success" ? (
                <div className={styles.successBox}>
                  <h2 className={styles.successTitle}>Mensagem Enviada</h2>
                  <p className={styles.successText}>
                    Recebemos sua mensagem sobre <strong>{assunto}</strong>. Nossa equipe
                    responderá pelo seu e-mail o mais breve possível.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatus("idle")}
                    className={styles.resetButton}
                  >
                    Enviar Outra Mensagem
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className={styles.form}>
                  <div className={styles.field}>
                    <span className={styles.label}>Assunto</span>
                    <div className={styles.topicRow}>
                      {ASSUNTOS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setAssunto(item)}
                          className={`${styles.topicChip} ${
                            assunto === item ? styles.topicChipActive : ""
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.fieldsGrid}>
                    <div className={styles.field}>
                      <label htmlFor="nome" className={styles.label}>
                        Nome
                      </label>
                      <input
                        type="text"
                        id="nome"
                        name="nome"
                        value={formData.nome}
                        onChange={handleChange}
                        required
                        className={styles.input}
                      />
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="email" className={styles.label}>
                        E-mail
                      </label>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        className={styles.input}
                      />
                    </div>

                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label htmlFor="telefone" className={styles.label}>
                        Telefone (opcional)
                      </label>
                      <input
                        type="tel"
                        id="telefone"
                        name="telefone"
                        value={formData.telefone}
                        onChange={handleChange}
                        className={styles.input}
                      />
                    </div>

                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label htmlFor="mensagem" className={styles.label}>
                        Mensagem
                      </label>
                      <textarea
                        id="mensagem"
                        name="mensagem"
                        value={formData.mensagem}
                        onChange={handleChange}
                        required
                        rows={5}
                        placeholder="Como podemos ajudar?"
                        className={styles.textarea}
                      />
                    </div>
                  </div>

                  <div className={styles.actionsRow}>
                    <button
                      type="submit"
                      className={styles.submitButton}
                      disabled={status === "sending"}
                    >
                      {status === "sending" ? "Enviando..." : "Enviar Mensagem"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
