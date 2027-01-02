"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./ProductCard.module.css";

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    description?: string | null;
    slug: string;
    price: number;
    sku_master?: string | null;
    colors?: string[];
    initialColor?: string;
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
  "cinza chumbo": ["chumbo", "_chm", "-chm"],
  "chumbo estonado": ["chumbo", "_chm", "-chm"],
  chumbo: ["chumbo", "_chm", "-chm"],
  "verde musgo": ["musgo", "verde", "_mus", "-mus"],
  musgo: ["musgo", "verde", "_mus", "-mus"],
  verde: ["verde", "musgo", "_mus", "-mus"],
  "azul marinho": ["marinho", "azul", "_mar", "-mar"],
  marinho: ["marinho", "azul", "_mar", "-mar"],
  azul: ["marinho", "azul", "_mar", "-mar"],
  marrom: ["marrom", "_mrm", "-mrm"],
  "vinho uva": ["vinho", "uva", "_vuv", "-vuv", "_vin"],
  vinho: ["vinho", "uva", "_vuv", "-vuv", "_vin"],
  preto: ["preto", "preta", "black", "_prt", "-prt", "_est", "-est"],
  branco: ["branco", "branca", "white", "_brc", "-brc"],
  "off-white": ["off-white", "offwhite", "off_white", "_off", "-off"],
  "off white": ["off-white", "offwhite", "off_white", "_off", "-off"],
  off: ["off-white", "offwhite", "off_white", "_off", "-off"],
  areia: ["areia", "bege", "_are", "-are"],
  bege: ["bege", "areia", "_are", "-are"],
  cinza: ["chumbo", "_chm", "-chm", "mescla", "_mes"],
  mescla: ["mescla", "cinza", "_mes", "-mes"],
  bordo: ["bordo", "_bor", "-bor"],
};

function normalizeVitrineText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function buildVitrineColorSlides(allUrls: string[], colorName?: string): string[] {
  if (!colorName || allUrls.length <= 1) return allUrls;

  const normColor = normalizeVitrineText(colorName);
  const firstTok = normColor.split(/[\s-]+/)[0];
  const tokens =
    VITRINE_COLOR_TOKENS[normColor] ||
    VITRINE_COLOR_TOKENS[firstTok] ||
    [normColor, firstTok].filter((t) => t.length >= 3);

  const isQuadro = (u: string) => /(quadro)/i.test(normalizeVitrineText(u));
  const isBack = (u: string) => /(costas|_back_|_back\.|verso)/i.test(normalizeVitrineText(u));
  const isArtistic = (u: string) => /(artistic_)/i.test(normalizeVitrineText(u));
  const isTechnical = (u: string) => /(mock_)/i.test(normalizeVitrineText(u)) && !isArtistic(u);

  const coverLow = normalizeVitrineText(allUrls[0] || "");
  const preferTechnical = coverLow.includes("mock_") && !coverLow.includes("artistic_");

  const colorMatches = allUrls.filter((u) => {
    if (isQuadro(u)) return false;
    const low = normalizeVitrineText(u);
    return tokens.some((tok) => tok.length >= 3 && low.includes(tok));
  });

  if (colorMatches.length === 0) return allUrls;

  // Na Vitrine 3:4, prioriza 3:4 -> 9:16 -> 1:1 -> qualquer, sem duplicar o mesmo mockup
  const pickBest = (candidates: string[]): string | null => {
    if (candidates.length === 0) return null;
    return (
      candidates.find((u) => normalizeVitrineText(u).includes("3x4")) ||
      candidates.find((u) => normalizeVitrineText(u).includes("9x16")) ||
      candidates.find((u) => normalizeVitrineText(u).includes("1x1")) ||
      candidates[0]
    );
  };

  const techFront = pickBest(colorMatches.filter((u) => isTechnical(u) && !isBack(u)));
  const techBack = pickBest(colorMatches.filter((u) => isTechnical(u) && isBack(u)));
  const artFront = pickBest(colorMatches.filter((u) => isArtistic(u) && !isBack(u)));
  const artBack = pickBest(colorMatches.filter((u) => isArtistic(u) && isBack(u)));
  const otherColorPhotos = colorMatches.filter((u) => !isTechnical(u) && !isArtistic(u));
  const quadroUrls = allUrls.filter((u) => isQuadro(u));

  const primaryPair = preferTechnical ? [techFront, techBack] : [artFront, artBack];
  const secondaryPair = preferTechnical ? [artFront, artBack] : [techFront, techBack];

  const ordered = [
    ...primaryPair,
    ...secondaryPair,
    ...otherColorPhotos,
    ...quadroUrls,
  ].filter((u): u is string => Boolean(u));

  const uniqueOrdered = Array.from(new Set(ordered));
  return uniqueOrdered.length > 0 ? uniqueOrdered : allUrls;
}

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
  const defaultColor = product.initialColor || product.colors?.[0] || "";
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const activeColor = selectedColor || defaultColor;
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

  const rawImageList = images && images.length > 0
    ? images.map((img) => img.image_url).filter(Boolean)
    : [];

  // Carrossel filtrado exclusivamente para a cor ativa (sorteada na abertura ou escolhida pelo cliente)
  const imageList = buildVitrineColorSlides(rawImageList, activeColor);
  const safeIndex = currentIndex < imageList.length ? currentIndex : 0;

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setCurrentIndex((prev) => (prev <= 0 ? imageList.length - 1 : prev - 1));
  };

  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onInspect?.();
    setCurrentIndex((prev) => (prev >= imageList.length - 1 ? 0 : prev + 1));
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
    setCurrentIndex(0);
  };

  const isSecondSlideBack =
    imageList.length >= 2 &&
    /(costas|_back_|_back\.|verso)/i.test(normalizeVitrineText(imageList[1]));
  const hoverBackImgUrl = safeIndex === 0 && isSecondSlideBack ? imageList[1] : null;
  const showHoverBack = isHovered && Boolean(hoverBackImgUrl);

  const handleShirtEnter = () => {
    setIsHovered(true);
  };

  const handleShirtLeave = () => {
    setIsHovered(false);
  };

  const handleCardMouseLeave = () => {
    setIsHovered(false);
    setCurrentIndex(0);
    onStopInspect?.();
  };

  const isLookbook = Number(product.price) === 0;

  const currentImgUrl = imageList[safeIndex] || imageList[0] || "";
  if (!currentImgUrl) {
    return <div className={styles.emptyCard} />;
  }

  const cardClassName = `${styles.card} ${isInspected ? styles.activeBorder : ""} ${
    isMilky ? styles.milkyGlass : ""
  } ${isVisibleInViewport ? styles.inViewport : ""}`;

  const carouselContent = (
    <div className={styles.carouselContainer}>
      {/* Imagem Ativa do Carrossel (Frente) */}
      <Image
        src={currentImgUrl}
        alt={`${product.name} - Imagem ${safeIndex + 1}`}
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
        className={`${styles.image} ${showHoverBack ? styles.frontHiddenOnHover : ""}`}
        priority={safeIndex === 0}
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

      {/* Zona de detecção do hover restrita à área da camiseta (não dispara nas bordas do card, título ou bolinhas de cor) */}
      <div
        onMouseEnter={handleShirtEnter}
        onMouseLeave={handleShirtLeave}
        style={{
          position: "absolute",
          top: "14%",
          bottom: "12%",
          left: "12%",
          right: "12%",
          zIndex: 5,
        }}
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
              className={`${styles.dot} ${idx === safeIndex ? styles.activeDot : ""}`}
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
      <div ref={cardRef} className={cardClassName} onMouseLeave={handleCardMouseLeave}>
        {carouselContent}
      </div>
    );
  }

  const productHref = activeColor
    ? `/produtos/${product.slug}?cor=${encodeURIComponent(activeColor)}`
    : `/produtos/${product.slug}`;

  return (
    <Link
      ref={cardRef}
      href={productHref}
      onMouseLeave={handleCardMouseLeave}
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
        {product.description && product.description.trim().length > 0 && (
          <p className={styles.description}>{product.description.trim()}</p>
        )}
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
                const isSel = activeColor === c;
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
                      background: isSel ? resolveVitrineHex(c) : "#D4D4D8",
                      border: isSel ? "1px solid rgba(0,0,0,0.38)" : "1px solid rgba(0,0,0,0.14)",
                      boxShadow: "none",
                      padding: 0,
                      cursor: "pointer",
                      transition: "background-color 0.18s ease",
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
