import React from "react";
import Image from "next/image";
import styles from "./page.module.css";

const muralImages = Array.from(
  { length: 32 },
  (_, i) => `/imagens/mural/mural_${i + 1}.png`
);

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
          {muralImages.map((src, index) => (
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
          ))}
        </div>
      </main>
    </div>
  );
}
