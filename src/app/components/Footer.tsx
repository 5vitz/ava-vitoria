"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Footer.module.css";

export interface FooterBrandProps {
  brandName?: string;
  cnpj?: string;
  location?: string;
  instagramUrl?: string;
  logoSrc?: string;
  poweredBy?: string;
}

export default function Footer({
  brandName = "AVA Sem Limites",
  cnpj = "55.197.681/0001-11",
  location = "Vitória | Espírito Santo | Brasil",
  instagramUrl = "https://instagram.com/avasemlimites",
  logoSrc = "/imagens/LOGO/logo_ava_transparent.png",
  poweredBy = "StarINK",
}: FooterBrandProps) {
  const pathname = usePathname();

  // Ocultar rodapé da loja dentro do painel administrativo
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const lineParts: string[] = [];
  if (cnpj) lineParts.push(`CNPJ: ${cnpj}`);
  if (brandName) lineParts.push(brandName);
  if (location) lineParts.push(location);
  if (poweredBy) lineParts.push(`Powered by ${poweredBy}`);
  const fullLegalLine = lineParts.join(" - ");

  return (
    <footer id="footer" className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.columns}>
          {/* Coluna 1: Logotipo da Marca */}
          <div className={styles.brandCol}>
            <Link href="/" className={styles.logoLink} aria-label={brandName}>
              <Image
                src={logoSrc}
                alt={brandName}
                width={220}
                height={110}
                className={styles.logoImage}
              />
            </Link>
          </div>

          {/* Coluna 2: Termos e Condições */}
          <div className={styles.column}>
            <h3 className={styles.columnTitle}>Termos e Condições</h3>
            <ul className={styles.linkList}>
              <li>
                <Link href="/atendimento?aba=politicas" className={styles.link}>
                  Termos de Uso
                </Link>
              </li>
              <li>
                <Link href="/atendimento?aba=politicas" className={styles.link}>
                  Política de Privacidade
                </Link>
              </li>
              <li>
                <Link href="/atendimento?aba=trocas" className={styles.link}>
                  Trocas e Devoluções
                </Link>
              </li>
            </ul>
          </div>

          {/* Coluna 3: Atendimento (Português direto e simples) */}
          <div className={styles.column}>
            <h3 className={styles.columnTitle}>Atendimento</h3>
            <ul className={styles.linkList}>
              <li>
                <Link href="/atendimento" className={styles.link}>
                  Central de Ajuda
                </Link>
              </li>
              <li>
                <Link href="/rastreio" className={styles.link}>
                  Rastrear Pedido
                </Link>
              </li>
              <li>
                <Link href="/contato" className={styles.link}>
                  Fale Conosco
                </Link>
              </li>
            </ul>
          </div>

          {/* Coluna 4: Marca */}
          <div className={styles.column}>
            <h3 className={styles.columnTitle}>{brandName}</h3>
            <ul className={styles.linkList}>
              <li>
                <Link href="/#vitrine" className={styles.link}>
                  Loja
                </Link>
              </li>
              <li>
                <Link href="/sobre-nos" className={styles.link}>
                  Sobre Nós
                </Link>
              </li>
            </ul>
          </div>

          {/* Coluna 5: Redes Sociais */}
          <div className={styles.socialCol}>
            <h3 className={styles.columnTitle}>Social</h3>
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.socialIconLink}
              aria-label={`Instagram ${brandName}`}
            >
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2.5" y="2.5" width="19" height="19" rx="5" ry="5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </div>
        </div>

        {/* Faixa Inferior: Razão Social / CNPJ / Localização + Botão Voltar ao Topo */}
        <div className={styles.bottomBar}>
          <span className={styles.legalSpacer} aria-hidden="true" />
          <p className={styles.legalInfo}>{fullLegalLine}</p>
          <button
            type="button"
            onClick={handleScrollTop}
            className={styles.scrollTopBtn}
            aria-label="Voltar ao topo"
            title="Voltar ao topo"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="19" x2="12" y2="5" />
              <polyline points="6 11 12 5 18 11" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
