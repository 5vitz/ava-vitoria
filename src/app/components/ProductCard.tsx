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
    sku_master?: string | null;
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
  chumbo: "#464747",
  "cinza chumbo": "#464747",
  "chumbo estonado": "#464747",
  "verde musgo": "#5B5D51",
  musgo: "#5B5D51",
  "azul marinho": "#4B5564",
  marinho: "#4B5564",
  marrom: "#8D684C",
  "vinho uva": "#5E545B",
  vinho: "#5E545B",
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
  const [isHovered, setIsHovered] = useState(false);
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

  const findImageIndexForColor = (colorName: string, side: "front" | "back"): number => {
    const norm = colorName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
    const firstTok = norm.split(/[\s-]+/)[0];
    const tokens = VITRINE_COLOR_TOKENS[firstTok] || [firstTok];
    const coverLow = (imageList[0] || "").toLowerCase();
    const preferTechnical = coverLow.includes("mock_") && !coverLow.includes("artistic_");

    const matchesColorAndSide = (u: string) => {
      const low = u.toLowerCase();
      if (low.includes("quadro_")) return false;
      const hasColor = tokens.some((tok) => tok.length >= 3 && low.includes(tok));
      const isBack = /(costas|_back_|_back\.|verso)/i.test(low);
      return hasColor && (side === "back" ? isBack : !isBack);
    };

    // 1) Prioriza o mesmo estilo da capa (Artístico ou Técnico) em 3:4 (Vitrine)
    const exact3x4Idx = imageList.findIndex((u) => {
      const low = u.toLowerCase();
      const sameStyle = preferTechnical ? low.includes("mock_") : low.includes("artistic_");
      return matchesColorAndSide(u) && sameStyle && low.includes("3x4");
    });
    if (exact3x4Idx >= 0) return exact3x4Idx;

    // 2) Mesmo estilo em 9:16 (retrocompatibilidade com grades anteriores)
    const exactStyleIdx = imageList.findIndex((u) => {
      const low = u.toLowerCase();
      const sameStyle = preferTechnical ? low.includes("mock_") : low.includes("artistic_");
      return matchesColorAndSide(u) && sameStyle && low.includes("9x16");
    });
    if (exactStyleIdx >= 0) return exactStyleIdx;

    // 3) Mesmo estilo em qualquer formato
    const styleIdx = imageList.findIndex((u) => {
      const low = u.toLowerCase();
      const sameStyle = preferTechnical ? low.includes("mock_") : low.includes("artistic_");
      return matchesColorAndSide(u) && sameStyle;
    });
    if (styleIdx >= 0) return styleIdx;

    // 4) Qualquer imagem da cor/lado
    return imageList.findIndex(matchesColorAndSide);
  };

  const handleColorDotClick = (e: React.MouseEvent, colorName: string) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setSelectedColor(colorName);
    const matchIdx = findImageIndexForColor(colorName, "front");
    if (matchIdx >= 0) {
      setCurrentIndex(matchIdx);
    }
  };

  const resolveHoverBackIndex = (): number => {
    if (selectedColor) {
      return findImageIndexForColor(selectedColor, "back");
    }
    if (currentIndex === 0 && imageList.length >= 2) {
      const coverColor = product.colors?.[0];
      const backIdx = coverColor ? findImageIndexForColor(coverColor, "back") : -1;
      return backIdx >= 0 ? backIdx : 1;
    }
    return -1;
  };

  const hoverBackIdx = resolveHoverBackIndex();
  const hoverBackImgUrl =
    hoverBackIdx >= 0 && hoverBackIdx !== currentIndex ? imageList[hoverBackIdx] : null;
  const showHoverBack = isHovered && Boolean(hoverBackImgUrl);

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    if (selectedColor) {
      const frontIdx = findImageIndexForColor(selectedColor, "front");
      if (frontIdx >= 0) setCurrentIndex(frontIdx);
    } else {
      setCurrentIndex(0);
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
      {/* Imagem Ativa do Carrossel (Frente) */}
      <Image
        src={currentImgUrl}
        alt={`${product.name} - Imagem ${currentIndex + 1}`}
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
        className={`${styles.image} ${showHoverBack ? styles.frontHiddenOnHover : ""}`}
        priority={currentIndex === 0}
      />
      {/* Camada de Costas para crossfade suave no hover sem pulo */}
      {hoverBackImgUrl && (
        <Image
          src={hoverBackImgUrl}
          alt={`${product.name} - Costas`}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={`${styles.hoverBackImage} ${showHoverBack ? styles.hoverBackVisible : ""}`}
        />
      )}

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

      {/* Informações Estáticas na parte inferior do Card + Código AVA + Bolinhas de Cor */}
      <div className={styles.info}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px", width: "100%" }}>
          <h3 className={styles.name}>{product.name}</h3>
          {product.sku_master && (
            <span
              style={{
                fontSize: "10px",
                fontWeight: 600,
                letterSpacing: "0.06em",
                color: "rgba(0, 0, 0, 0.45)",
                flexShrink: 0,
              }}
            >
              {product.sku_master}
            </span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", width: "100%" }}>
          <span className={styles.price}>
            R$ {Number(product.price).toFixed(2)}
          </span>
          {product.colors && product.colors.length >= 1 && (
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
