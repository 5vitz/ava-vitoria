import React from "react";
import Image from "next/image";
import styles from "./page.module.css";

const muralImages = Array.from(
  { length: 32 },
  (_, i) => `/imagens/mural/mural_${i + 1}.png`
);

// Capítulos (Cards Divisores estilo Cinema Mudo · Década de 1920)
const CHAPTER_CARDS: Record<number, string> = {
  0: "Tudo começou há 20 anos, quando cinco amigos de regiões diferentes do Brasil se juntaram para fazer uma viagem de férias em um clássico verão canarinho. O destino era a famosa praia da Guarda do Embaú, em Santa Catarina. Motivados pela amizade, esses amigos sentiram a necessidade de criar algo que representasse esse sentimento. Eles nomearam de “AVANOWRES”. O nome era muito grande para escrever no bico da prancha — tiveram que abreviar, e assim surgiu a AVA...",
};

function SilentFilmFrame() {
  return (
    <svg
      viewBox="0 0 1024 574"
      preserveAspectRatio="none"
      className={styles.silentFilmFrame}
      aria-hidden="true"
    >
      <defs>
        {/* Ornamento clássico de canto (Cinema Mudo · Art Nouveau), espelhado nos 4 cantos */}
        <g id="silent-corner" fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
          {/* Espiral e pétalas do canto */}
          <path d="M 38 118 C 28 84, 34 52, 62 34 C 84 20, 118 22, 148 34" strokeWidth="2.1" />
          <path d="M 48 106 C 42 80, 48 56, 70 42 C 90 30, 114 32, 136 42" strokeWidth="1.2" opacity="0.88" />
          {/* Flor estilizada no vértice */}
          <path d="M 62 48 C 46 38, 42 22, 58 24 C 66 25, 68 38, 62 48 Z" strokeWidth="1.6" />
          <path d="M 62 48 C 72 30, 90 24, 88 38 C 86 46, 72 48, 62 48 Z" strokeWidth="1.6" />
          <path d="M 62 48 C 44 52, 34 68, 46 74 C 54 78, 60 62, 62 48 Z" strokeWidth="1.6" />
          <path d="M 62 48 C 78 52, 88 64, 78 72 C 70 76, 64 62, 62 48 Z" strokeWidth="1.4" opacity="0.9" />
          <circle cx="62" cy="48" r="2.6" fill="#FFFFFF" stroke="none" />
          {/* Voluta horizontal superior */}
          <path d="M 148 34 C 166 40, 180 28, 172 20 C 165 14, 154 22, 160 30" strokeWidth="1.6" />
          {/* Voluta vertical lateral */}
          <path d="M 38 118 C 46 138, 30 156, 22 146 C 16 138, 26 128, 34 134" strokeWidth="1.6" />
        </g>

        {/* Broche ornamental central das laterais esquerda e direita */}
        <g id="silent-side-clasp" fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 36 266 C 24 272, 24 282, 36 287 C 24 292, 24 302, 36 308" strokeWidth="1.9" />
          <path d="M 36 274 C 46 278, 46 296, 36 300" strokeWidth="1.5" />
          <circle cx="36" cy="287" r="2.5" fill="#FFFFFF" stroke="none" />
        </g>
      </defs>

      {/* Moldura externa fina contínua */}
      <rect
        x="18"
        y="16"
        width="988"
        height="542"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1"
        opacity="0.32"
      />

      {/* Linhas horizontais principais (topo e base) conectando os cantos */}
      <line x1="176" y1="30" x2="848" y2="30" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="210" y1="36" x2="814" y2="36" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.7" />
      <line x1="176" y1="544" x2="848" y2="544" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="210" y1="538" x2="814" y2="538" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.7" />

      {/* Linhas verticais suaves conectando os cantos ao broche lateral */}
      <line x1="36" y1="150" x2="36" y2="262" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />
      <line x1="36" y1="312" x2="36" y2="424" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />
      <line x1="988" y1="150" x2="988" y2="262" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />
      <line x1="988" y1="312" x2="988" y2="424" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />

      {/* 4 cantos perfeitamente simétricos */}
      <use href="#silent-corner" />
      <use href="#silent-corner" transform="translate(1024, 0) scale(-1, 1)" />
      <use href="#silent-corner" transform="translate(0, 574) scale(1, -1)" />
      <use href="#silent-corner" transform="translate(1024, 574) scale(-1, -1)" />

      {/* Broches laterais esquerdo e direito */}
      <use href="#silent-side-clasp" />
      <use href="#silent-side-clasp" transform="translate(1024, 0) scale(-1, 1)" />
    </svg>
  );
}

export default function SobreNos() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.sectionHeader}>
          <h1 className={styles.sectionTitle}>Mural Ava</h1>
          <p className={styles.sectionSubtitle}>
            A nossa história registrada nas ruas, na música, no skate e na comunidade.
          </p>
        </div>

        <div className={styles.boardsStack}>
          {muralImages.map((src, index) => {
            const chapterText = CHAPTER_CARDS[index];
            if (chapterText) {
              return (
                <figure
                  key={src}
                  className={`${styles.boardItem} ${styles.chapterBoard}`}
                >
                  <SilentFilmFrame />
                  <p className={styles.chapterText}>{chapterText}</p>
                </figure>
              );
            }

            return (
              <figure key={src} className={styles.boardItem}>
                <Image
                  src={src}
                  alt={`Mural AVA Sem Limites — Prancha ${index + 1}`}
                  width={1024}
                  height={574}
                  sizes="100vw"
                  className={styles.boardImage}
                  priority={index < 2}
                />
              </figure>
            );
          })}
        </div>
      </main>
    </div>
  );
}
