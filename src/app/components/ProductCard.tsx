"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./ProductCard.module.css";

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    colors?: string[];
  };
  images: Array<{
    image_url: string;
  }>;
  onInspect?: () => void;
  onStopInspect?: () => void;
  isInspected?: boolean;
  isMilky?: boolean;
}

const VITRINE_COLOR_HEX: Record<string, string> = {
  preto: "#161618",
  branco: "#FFFFFF",
  "off-white": "#F5F2EB",
  "off white": "#F5F2EB",
  marfim: "#EFECE2",
  chumbo: "#3D3F44",
  "cinza chumbo": "#3D3F44",
  "chumbo estonado": "#3D3F44",
  "verde musgo": "#3F4A3C",
  musgo: "#3F4A3C",
  "azul marinho": "#1E2A3A",
  marinho: "#1E2A3A",
  marrom: "#5B3E31",
  "vinho uva": "#522130",
  vinho: "#5A232B",
  bordo: "#5C1F2A",
  areia: "#D8C7B2",
  mescla: "#A1A1AA",
};

const VITRINE_COLOR_TOKENS: Record<string, string[]> = {
  preto: ["preto", "preta", "_prt", "-prt"],
  branco: ["branco", "branca", "_brc", "-brc"],
  off: ["off-white", "offwhite", "_off", "-off"],
  chumbo: ["chumbo", "_chm", "-chm"],
  cinza: ["chumbo", "_chm", "-chm", "mescla", "_mes"],
  verde: ["verde", "musgo", "_mus", "-mus"],
  musgo: ["musgo", "verde", "_mus", "-mus"],
  azul: ["marinho", "azul", "_mar", "-mar"],
  marinho: ["marinho", "azul", "_mar", "-mar"],
  marrom: ["marrom", "_mrm", "-mrm"],
  vinho: ["vinho", "uva", "_vuv", "-vuv", "_vin"],
};

function resolveVitrineHex(colorName: string): string {
  const key = colorName.trim().toLowerCase();
  if (VITRINE_COLOR_HEX[key]) return VITRINE_COLOR_HEX[key];
  for (const [k, hex] of Object.entries(VITRINE_COLOR_HEX)) {
    if (key.includes(k)) return hex;
  }
  return "#3D3F44";
}

export default function ProductCard({
  product,
  images,
  onInspect,
  onStopInspect,
  isInspected,
  isMilky,
}: ProductCardProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [isVisibleInViewport, setIsVisibleInViewport] = useState(false);
  const cardRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          // Quando o card atinge 50% ou mais de visibilidade no celular/viewport
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            setIsVisibleInViewport(true);
          } else {
            setIsVisibleInViewport(false);
          }
        });
      },
      {
        threshold: 0.5, // >50% de visibilidade
      }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  const imageList = images && images.length > 0
    ? images.map((img) => img.image_url)
    : ["/imagens/COLECAO/01.jpg"];

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setCurrentIndex((prev) => (prev === 0 ? imageList.length - 1 : prev - 1));
  };

  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setCurrentIndex((prev) => (prev === imageList.length - 1 ? 0 : prev + 1));
  };

  const handleDotClick = (e: React.MouseEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setCurrentIndex(index);
  };

  const handleColorDotClick = (e: React.MouseEvent, colorName: string) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setSelectedColor(colorName);
    const norm = colorName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
    const firstTok = norm.split(/[\s-]+/)[0];
    const tokens = VITRINE_COLOR_TOKENS[firstTok] || [firstTok];
    const matchIdx = imageList.findIndex((u) => {
      const low = u.toLowerCase();
      return tokens.some((tok) => tok.length >= 3 && low.includes(tok)) && !/(costas|back|verso)/i.test(low);
    });
    if (matchIdx >= 0) {
      setCurrentIndex(matchIdx);
    }
  };

  const handleMouseEnter = () => {
    if (!selectedColor && currentIndex === 0 && imageList.length >= 2) {
      setCurrentIndex(1);
    }
  };

  const handleMouseLeave = () => {
    if (!selectedColor) {
      setCurrentIndex(0); // Retorna automaticamente para a 1ª imagem (capa da frente)
    }
    onStopInspect?.();
  };

  const isLookbook = Number(product.price) === 0;

  const currentImgUrl = imageList[currentIndex] || imageList[0];

  const cardClassName = `${styles.card} ${isInspected ? styles.activeBorder : ""} ${
    isMilky ? styles.milkyGlass : ""
  } ${isVisibleInViewport ? styles.inViewport : ""}`;

  const carouselContent = (
    <div className={styles.carouselContainer}>
      {/* Imagem Ativa do Carrossel */}
      <Image
        src={currentImgUrl}
        alt={`${product.name} - Imagem ${currentIndex + 1}`}
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
        className={styles.image}
        priority={currentIndex === 0}
      />

      {/* Setas de Navegação Lateral (se houver mais de 1 imagem) */}
      {imageList.length > 1 && (
        <>
          <button
            type="button"
            className={`${styles.navBtn} ${styles.prevBtn}`}
            onClick={handlePrev}
            aria-label="Imagem anterior"
          >
            ‹
          </button>
          <button
            type="button"
            className={`${styles.navBtn} ${styles.nextBtn}`}
            onClick={handleNext}
            aria-label="Próxima imagem"
          >
            ›
          </button>
        </>
      )}

      {/* Indicadores em Bolinhas (Dots estilo Instagram) */}
      {imageList.length > 1 && (
        <div className={styles.dotsContainer}>
          {imageList.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`${styles.dot} ${idx === currentIndex ? styles.activeDot : ""}`}
              onClick={(e) => handleDotClick(e, idx)}
              aria-label={`Ir para imagem ${idx + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );

  if (isLookbook) {
    return (
      <div ref={cardRef} className={cardClassName} onMouseLeave={handleMouseLeave}>
        {carouselContent}
      </div>
    );
  }

  const productHref = selectedColor
    ? `/produtos/${product.slug}?cor=${encodeURIComponent(selectedColor)}`
    : `/produtos/${product.slug}`;

  return (
    <Link
      ref={cardRef}
      href={productHref}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cardClassName}
    >
      {carouselContent}

      {/* Informações Estáticas na parte inferior do Card + Bolinhas de Cor (Opção A) */}
      <div className={styles.info}>
        <h3 className={styles.name}>{product.name}</h3>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", width: "100%" }}>
          <span className={styles.price}>
            R$ {Number(product.price).toFixed(2)}
          </span>
          {product.colors && product.colors.length > 1 && (
            <div
              style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              {product.colors.map((c) => {
                const isSel = selectedColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={(e) => handleColorDotClick(e, c)}
                    title={`Cor: ${c}`}
                    aria-label={`Selecionar cor ${c}`}
                    style={{
                      width: "11px",
                      height: "11px",
                      borderRadius: "50%",
                      background: resolveVitrineHex(c),
                      border: isSel ? "1.5px solid #111111" : "1px solid rgba(0,0,0,0.28)",
                      boxShadow: isSel ? "0 0 0 1.5px #FEFCF5, 0 0 0 3px #111111" : "none",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
