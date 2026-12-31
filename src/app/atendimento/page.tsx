"use client";

import React from "react";
import AtendimentoSection from "@/app/components/AtendimentoSection";
import styles from "./atendimento.module.css";

export default function AtendimentoPage() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <AtendimentoSection showTabs />
      </main>
    </div>
  );
}
