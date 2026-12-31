"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useCart } from "@/lib/cartContext";
import { resolveDimonaGarmentSpec } from "@/lib/dimonaProductSpecs";
import styles from "./product-details.module.css";
import Link from "next/link";

interface Variant {
  id: string;
  size: string;
  color: string;
  quantity: number;
}

interface ShippingOption {
  service: string;
  carrier: string;
  price: number;
  daysMin: number;
  daysMax: number;
  source: string;
}

interface ProductDetailsClientProps {
  initialColor?: string;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    description: string | null;
    product_category?: string | null;
    size_chart?: any;
    images: {
      image_url: string;
    }[];
    variants: Variant[];
  };
}

// Mapeamento de cores oficiais da malha Dimona para as bolinhas clicáveis
const COLOR_HEX_MAP: Record<string, string> = {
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
  bordô: "#5C1F2A",
  areia: "#D8C7B2",
  bege: "#D8C7B2",
  cinza: "#9CA3AF",
  mescla: "#A1A1AA",
  vermelho: "#B91C1C",
  terracota: "#A6543A",
};

function resolveColorHex(colorName: string): string {
  const key = colorName.trim().toLowerCase();
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  for (const [k, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(k)) return hex;
  }
  return "#161618";
}

function formatCepMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return digits;
}

const SIZE_ORDER = ["PP", "P", "M", "G", "GG", "XG", "XGG", "G1", "G2", "G3", "G4"];

const COLOR_URL_TOKENS: Record<string, string[]> = {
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
  cinza: ["chumbo", "_chm", "-chm", "cinza", "mescla", "_mes", "-mes"],
  mescla: ["mescla", "cinza", "_mes", "-mes"],
  bordo: ["bordo", "_bor", "-bor"],
};

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Filtra a galeria da Tela de Compra exclusivamente para a cor selecionada,
 * sem duplicar 3:4 + 1:1 do mesmo mockup, na ordem:
 * Mockup Técnico Frente -> Mockup Técnico Costas -> Mockup Artístico Frente -> Mockup Artístico Costas -> Quadro A3.
 */
function filterGalleryImagesForColor(allUrls: string[], colorName?: string): string[] {
  if (!colorName || allUrls.length <= 1) return allUrls;

  const normColor = normalizeForMatch(colorName);
  const firstToken = normColor.split(/[\s-]+/)[0];
  const tokens =
    COLOR_URL_TOKENS[normColor] ||
    COLOR_URL_TOKENS[firstToken] ||
    [normColor, firstToken].filter((t) => t.length >= 3);

  const isQuadro = (u: string) => /(quadro)/i.test(normalizeForMatch(u));
  const isBack = (u: string) => /(costas|_back_|_back\.|verso)/i.test(normalizeForMatch(u));
  const isArtistic = (u: string) => /(artistic_)/i.test(normalizeForMatch(u));
  const isTechnical = (u: string) => /(mock_)/i.test(normalizeForMatch(u)) && !isArtistic(u);

  const colorMatches = allUrls.filter((u) => {
    if (isQuadro(u)) return false;
    const low = normalizeForMatch(u);
    return tokens.some((tok) => tok.length >= 3 && low.includes(tok));
  });

  if (colorMatches.length === 0) return allUrls;

  // Escolhe a melhor versão única (prioriza 1:1 na Tela de Compra; fallback 3:4 -> 9:16 -> qualquer)
  const pickBest = (candidates: string[]): string | null => {
    if (candidates.length === 0) return null;
    return (
      candidates.find((u) => normalizeForMatch(u).includes("1x1")) ||
      candidates.find((u) => normalizeForMatch(u).includes("3x4")) ||
      candidates.find((u) => normalizeForMatch(u).includes("9x16")) ||
      candidates[0]
    );
  };

  const techFront = pickBest(colorMatches.filter((u) => isTechnical(u) && !isBack(u)));
  const techBack = pickBest(colorMatches.filter((u) => isTechnical(u) && isBack(u)));
  const artFront = pickBest(colorMatches.filter((u) => isArtistic(u) && !isBack(u)));
  const artBack = pickBest(colorMatches.filter((u) => isArtistic(u) && isBack(u)));

  // Outras fotos específicas da cor que não seguem prefixo mock_/artistic_ (ex.: fotos editoriais/lookbook extras)
  const otherColorPhotos = colorMatches.filter((u) => !isTechnical(u) && !isArtistic(u));
  const quadroUrls = allUrls.filter((u) => isQuadro(u));

  const ordered = [
    techFront,
    techBack,
    artFront,
    artBack,
    ...otherColorPhotos,
    ...quadroUrls,
  ].filter((u): u is string => Boolean(u));

  const uniqueOrdered = Array.from(new Set(ordered));
  return uniqueOrdered.length > 0 ? uniqueOrdered : allUrls;
}

export function ProductGalleryColumn({
  defaultImages,
  initialColor,
  alt,
}: {
  defaultImages: string[];
  initialColor?: string;
  alt: string;
}) {
  const [galleryImages, setGalleryImages] = useState<string[]>(() =>
    filterGalleryImagesForColor(defaultImages, initialColor)
  );

  useEffect(() => {
    setGalleryImages(filterGalleryImagesForColor(defaultImages, initialColor));
  }, [defaultImages, initialColor]);

  useEffect(() => {
    const onColorGallery = (e: Event) => {
      const custom = e as CustomEvent<{ images?: string[]; imageUrl?: string }>;
      if (Array.isArray(custom.detail?.images) && custom.detail.images.length > 0) {
        setGalleryImages(custom.detail.images);
      } else if (custom.detail?.imageUrl) {
        setGalleryImages((prev) => [
          custom.detail.imageUrl!,
          ...prev.filter((u) => u !== custom.detail.imageUrl),
        ]);
      }
    };
    window.addEventListener("ava:product-color-image", onColorGallery);
    return () => window.removeEventListener("ava:product-color-image", onColorGallery);
  }, []);

  return (
    <div className={styles.galleryColumn}>
      {galleryImages.map((imageUrl, idx) => (
        <div key={`${imageUrl}-${idx}`} className={styles.imageCard}>
          <Image
            src={imageUrl}
            alt={idx === 0 ? alt : `${alt} - foto ${idx + 1}`}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className={styles.productImage}
            priority={idx === 0}
          />
        </div>
      ))}
    </div>
  );
}

export function ProductPrimaryImage({
  defaultImageUrl,
  alt,
}: {
  defaultImageUrl: string;
  alt: string;
}) {
  return <ProductGalleryColumn defaultImages={[defaultImageUrl]} alt={alt} />;
}

export default function ProductDetailsClient({ product, initialColor }: ProductDetailsClientProps) {
  const { addToCart } = useCart();

  // Extrair tamanhos ordenados e cores únicos das variantes
  const availableSizes = Array.from(new Set(product.variants.map((v) => v.size))).sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  const availableColors = Array.from(new Set(product.variants.map((v) => v.color)));
  const matchedInitialColor =
    (initialColor &&
      availableColors.find((c) => c.toLowerCase() === initialColor.trim().toLowerCase())) ||
    availableColors.find((c) => c.toLowerCase().includes("chumbo")) ||
    availableColors[0] ||
    "";

  const [selectedColor, setSelectedColor] = useState<string>(matchedInitialColor);
  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[0] || "");
  const [quantity, setQuantity] = useState<number>(1);
  const [mounted, setMounted] = useState(false);

  // Calculadora de Frete por CEP
  const [cepInput, setCepInput] = useState("");
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingResult, setShippingResult] = useState<{
    destination: string;
    options: ShippingOption[];
  } | null>(null);
  const [selectedShippingIdx, setSelectedShippingIdx] = useState<number>(0);

  // 3 Acordeões Minimalistas retráteis (fechados por padrão — estilo High Company)
  const [openAccordion, setOpenAccordion] = useState<"COMPOSICAO" | "MEDIDAS" | "LAVAGEM" | null>(
    null
  );
  const toggleAccordion = (key: "COMPOSICAO" | "MEDIDAS" | "LAVAGEM") => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // Ao selecionar uma cor, filtra a galeria exclusivamente para o grupo daquela cor
  const handleSelectColor = (color: string) => {
    setSelectedColor(color);
    if (product.images.length <= 1) return;

    const allUrls = product.images.map((img) => img.image_url);
    const orderedUrls = filterGalleryImagesForColor(allUrls, color);

    if (orderedUrls.length > 0) {
      window.dispatchEvent(
        new CustomEvent("ava:product-color-image", {
          detail: { imageUrl: orderedUrls[0], images: orderedUrls },
        })
      );
    }
  };

  // Sincroniza a galeria imediatamente ao montar para a cor inicial (?cor= da Vitrine ou Cinza Chumbo default)
  useEffect(() => {
    if (matchedInitialColor) {
      handleSelectColor(matchedInitialColor);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedInitialColor]);

  // Variante exata (Print-on-Demand: sempre disponível sob demanda)
  const selectedVariant = product.variants.find(
    (v) => v.size === selectedSize && v.color === selectedColor
  );

  const cepInputRef = React.useRef<HTMLInputElement | null>(null);

  const selectedShippingOption =
    shippingResult && shippingResult.options[selectedShippingIdx]
      ? shippingResult.options[selectedShippingIdx]
      : null;

  const handleAddToCart = () => {
    if (!selectedSize || !selectedColor || !selectedVariant) return;

    if (cepInput.replace(/\D/g, "").length !== 8 || !shippingResult || !selectedShippingOption) {
      setShippingError("Por favor, defina o Frete antes da compra!");
      cepInputRef.current?.focus();
      return;
    }

    setShippingError(null);
    try {
      window.sessionStorage.setItem(
        "ava_selected_shipping_v1",
        JSON.stringify({
          cep: cepInput.replace(/\D/g, ""),
          service: selectedShippingOption.service,
          options: shippingResult.options,
          selectedIdx: selectedShippingIdx,
        })
      );
    } catch {
      // Silencioso
    }

    const activeColorGallery = filterGalleryImagesForColor(
      product.images.map((img) => img.image_url),
      selectedColor
    );
    const imageUrl =
      activeColorGallery[0] ||
      (product.images.length > 0 ? product.images[0].image_url : "/imagens/COLECAO/01.jpg");

    addToCart({
      id: product.id,
      variantId: selectedVariant.id,
      name: product.name,
      price: Number(product.price),
      image: imageUrl,
      size: selectedSize,
      color: selectedColor,
      quantity,
    });
  };

  const handleCalculateShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cepInput.replace(/\D/g, "");
    if (digits.length !== 8) {
      setShippingError("Digite um CEP válido com 8 números.");
      setShippingResult(null);
      return;
    }

    setShippingLoading(true);
    setShippingError(null);
    try {
      const res = await fetch("/api/shipping/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cep: digits, quantity }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setShippingError(data.error || "Não foi possível calcular o frete para este CEP.");
        setShippingResult(null);
        return;
      }
      setShippingResult({
        destination: data.destination,
        options: data.options || [],
      });
      setSelectedShippingIdx(0);
    } catch {
      setShippingError("Erro de conexão ao consultar o frete.");
    } finally {
      setShippingLoading(false);
    }
  };

  const isButtonDisabled = !mounted || !selectedSize || !selectedColor || !selectedVariant;

  return (
    <div className={styles.detailsColumn}>
      <Link href="/" className={styles.backLink}>
        ← Voltar ao catálogo
      </Link>

      <div className={styles.titleBlock}>
        <h1 className={styles.name}>{product.name}</h1>
        <span className={styles.price}>
          {Number(product.price) > 0
            ? `R$ ${Number(product.price).toFixed(2).replace(".", ",")}`
            : "Lookbook Editorial"}
        </span>
      </div>

      {Number(product.price) > 0 ? (
        <div className={styles.optionsSection}>
          {/* 1. Bolinhas de Cor Clicáveis (trocam a cor da camiseta na foto principal) */}
          <div className={styles.optionGroup}>
            <span className={styles.optionLabel}>
              Cor: <strong>{selectedColor || "Selecione"}</strong>
            </span>
            <div className={styles.colorSwatchesRow}>
              {availableColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => handleSelectColor(color)}
                  className={`${styles.colorSwatchBtn} ${
                    selectedColor === color ? styles.colorSwatchBtnActive : ""
                  }`}
                  title={`Ver peça na cor ${color}`}
                >
                  <span
                    className={styles.colorDot}
                    style={{ backgroundColor: resolveColorHex(color) }}
                  />
                  <span>{color}</span>
                </button>
              ))}
            </div>
            <p className={styles.colorDisclaimer}>
              As tonalidades podem apresentar sutis variações conforme a iluminação, o processo artesanal estonado e a calibração da sua tela.
            </p>
          </div>

          {/* 2. Seletor de Tamanhos */}
          <div className={styles.optionGroup}>
            <span className={styles.optionLabel}>Tamanho</span>
            <div className={styles.selectorGrid}>
              {availableSizes.map((size) => {
                const variantForSize = product.variants.find(
                  (v) => v.size === size && (selectedColor ? v.color === selectedColor : true)
                );

                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    disabled={selectedColor ? !variantForSize : false}
                    className={`${styles.sizeButton} ${
                      selectedSize === size ? styles.sizeButtonActive : ""
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Quantidade (- 1 +) + Botão COMPRAR */}
          <div className={styles.buyRow}>
            <div className={styles.qtyBox}>
              <button
                type="button"
                className={styles.qtyBtn}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
              >
                −
              </button>
              <span className={styles.qtyValue}>{quantity}</span>
              <button
                type="button"
                className={styles.qtyBtn}
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Aumentar quantidade"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isButtonDisabled}
              className={styles.buyBtn}
            >
              {isButtonDisabled ? "Selecione Cor e Tamanho" : "Comprar"}
            </button>
          </div>

          {/* 4. Calculadora de Frete por CEP */}
          <div className={styles.shippingBox}>
            <form onSubmit={handleCalculateShipping} className={styles.cepRow}>
              <input
                ref={cepInputRef}
                type="text"
                inputMode="numeric"
                value={cepInput}
                onChange={(e) => setCepInput(formatCepMask(e.target.value))}
                placeholder="Digite seu CEP"
                className={styles.cepInput}
                maxLength={9}
              />
              <button
                type="submit"
                disabled={shippingLoading}
                className={styles.cepBtn}
              >
                {shippingLoading ? "Calculando..." : "Calcular"}
              </button>
            </form>

            {shippingError && <div className={styles.shippingError}>{shippingError}</div>}

            {shippingResult && (
              <div className={styles.shippingResults}>
                <div className={styles.shippingDest}>
                  Entrega para <strong>{shippingResult.destination}</strong> (selecione a opção desejada)
                </div>
                {shippingResult.options.map((opt, idx) => {
                  const isSelected = idx === selectedShippingIdx;
                  return (
                    <label
                      key={opt.service}
                      className={`${styles.shippingOptionRow} ${
                        isSelected ? styles.shippingOptionRowActive : ""
                      }`}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                          type="radio"
                          name="ava-product-shipping"
                          checked={isSelected}
                          onChange={() => setSelectedShippingIdx(idx)}
                          style={{ accentColor: "#111111", cursor: "pointer" }}
                        />
                        <div>
                          <strong>{opt.service}</strong>
                          <div style={{ fontSize: "0.72rem", color: "rgba(0,0,0,0.6)" }}>
                            {opt.daysMin} a {opt.daysMax} dias úteis
                          </div>
                        </div>
                      </div>
                      <strong>R$ {opt.price.toFixed(2).replace(".", ",")}</strong>
                    </label>
                  );
                })}
                {selectedShippingOption && (
                  <div className={styles.shippingTotalRow}>
                    <span>
                      Total ({quantity}× + {selectedShippingOption.service})
                    </span>
                    <strong>
                      R${" "}
                      {(Number(product.price) * quantity + Number(selectedShippingOption.price))
                        .toFixed(2)
                        .replace(".", ",")}
                    </strong>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. Acordeões Minimalistas Retráteis (fechados por padrão — zero barra de rolagem) */}
          {(() => {
            const spec = resolveDimonaGarmentSpec(product.product_category, product.name);
            return (
              <div className={styles.accordionList}>
                <div className={styles.accordionItem}>
                  <button
                    type="button"
                    onClick={() => toggleAccordion("COMPOSICAO")}
                    className={styles.accordionTrigger}
                    aria-expanded={openAccordion === "COMPOSICAO"}
                  >
                    <span>Detalhes e Composição</span>
                    <span
                      className={`${styles.accordionChevron} ${
                        openAccordion === "COMPOSICAO" ? styles.accordionChevronOpen : ""
                      }`}
                      aria-hidden="true"
                    >
                      ⌄
                    </span>
                  </button>
                  {openAccordion === "COMPOSICAO" && (
                    <div className={styles.accordionBody}>
                      {product.description && (
                        <p className={styles.description}>{product.description}</p>
                      )}
                      {spec.composition.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.accordionItem}>
                  <button
                    type="button"
                    onClick={() => toggleAccordion("MEDIDAS")}
                    className={styles.accordionTrigger}
                    aria-expanded={openAccordion === "MEDIDAS"}
                  >
                    <span>Medidas</span>
                    <span
                      className={`${styles.accordionChevron} ${
                        openAccordion === "MEDIDAS" ? styles.accordionChevronOpen : ""
                      }`}
                      aria-hidden="true"
                    >
                      ⌄
                    </span>
                  </button>
                  {openAccordion === "MEDIDAS" && (
                    <div className={styles.accordionBody}>
                      <table className={styles.measureTable}>
                        <thead>
                          <tr>
                            <th>Tamanho</th>
                            <th>Altura (cm)</th>
                            <th>Largura (cm)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {spec.measurements.map((row) => (
                            <tr key={row.size}>
                              <td>{row.size}</td>
                              <td>{row.heightCm} cm</td>
                              <td>{row.widthCm} cm</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div style={{ fontSize: "0.74rem", color: "rgba(0,0,0,0.6)", marginTop: "6px" }}>
                        * Referência oficial {spec.label}. As medidas podem variar até 2 cm devido à confecção.
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.accordionItem}>
                  <button
                    type="button"
                    onClick={() => toggleAccordion("LAVAGEM")}
                    className={styles.accordionTrigger}
                    aria-expanded={openAccordion === "LAVAGEM"}
                  >
                    <span>Instruções de Lavagem</span>
                    <span
                      className={`${styles.accordionChevron} ${
                        openAccordion === "LAVAGEM" ? styles.accordionChevronOpen : ""
                      }`}
                      aria-hidden="true"
                    >
                      ⌄
                    </span>
                  </button>
                  {openAccordion === "LAVAGEM" && (
                    <div className={styles.accordionBody}>
                      {spec.careInstructions.map((line, i) => (
                        <div key={i}>• {line}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        <div
          style={{
            padding: "15px 0",
            fontSize: "0.9rem",
            color: "var(--color-text-secondary)",
          }}
        >
          Peça de exibição editorial. Para adquirir este produto, selecione a versão correspondente no catálogo.
        </div>
      )}
    </div>
  );
}

export function ScrollToTopButton() {
  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={styles.scrollToTopContainer}>
      <button onClick={handleScrollTop} className={styles.scrollToTopBtn}>
        ↑ Voltar ao Topo
      </button>
    </div>
  );
}
