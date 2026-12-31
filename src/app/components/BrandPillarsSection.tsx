import React from "react";
import styles from "./BrandPillarsSection.module.css";

const PILLARS = [
  {
    index: "01",
    title: "Algodão Premium",
    description:
      "Malha 100% algodão fio 30.1 penteado e estonado pré-encolhido, com toque macio e caimento estruturado.",
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6.5 4.5 9.5 3a3.5 3.5 0 0 0 5 0l3 1.5 3.5 3.5-2.5 3-1.5-1V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10l-1.5 1L3 8l3.5-3.5Z" />
      </svg>
    ),
  },
  {
    index: "02",
    title: "Estampa em Alta Definição",
    description:
      "Impressão digital direto no tecido produzida sob demanda, com cores vivas, alta durabilidade e toque suave.",
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
  {
    index: "03",
    title: "Envio para Todo o Brasil",
    description:
      "Produção em 3 a 5 dias úteis com código de rastreamento para acompanhar seu pedido da fábrica até a sua porta.",
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="6" width="13" height="11" />
        <polygon points="15 9 19 9 22 12 22 17 15 17 15 9" />
        <circle cx="6.5" cy="18.5" r="1.8" />
        <circle cx="18" cy="18.5" r="1.8" />
      </svg>
    ),
  },
  {
    index: "04",
    title: "Troca Fácil em 7 Dias",
    description:
      "Troca ou devolução sem burocracia em até 7 dias após o recebimento e garantia legal de 90 dias de fábrica.",
    icon: (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" />
        <polyline points="21 3 21 8 16 8" />
        <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" />
        <polyline points="3 21 3 16 8 16" />
      </svg>
    ),
  },
];

export default function BrandPillarsSection() {
  return (
    <section className={styles.section} aria-label="Diferenciais das peças AVA Sem Limites">
      <div className={styles.grid}>
        {PILLARS.map((item) => (
          <article key={item.index} className={styles.card}>
            <div className={styles.cardTop}>
              <span className={styles.index}>{item.index}</span>
              <span className={styles.icon}>{item.icon}</span>
            </div>
            <h3 className={styles.title}>{item.title}</h3>
            <p className={styles.description}>{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
