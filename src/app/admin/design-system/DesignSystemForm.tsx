"use client";

import React, { useState, useEffect } from "react";
import { saveDesignSystem } from "./actions";
import styles from "../admin-cockpit.module.css";

// Seleção cirúrgica de fontes (incluindo Exotc350 da marca AVA + fontes display + 50 Google Fonts)
const GOOGLE_FONTS = [
  // Fonte Oficial da Marca AVA (Menu)
  "Exotc350",

  // Display / Conceituais (Títulos de Coleções AVA)
  "Geostar",
  "Gruppo",
  "Syncopate",
  "Unbounded",
  "Stardos Stencil",
  "Rubik Spray Paint",
  "Rock Salt",
  "WindSong",
  "Raleway Dots",
  "Sedgwick Ave Display",

  // Serif (Títulos Expressivos / Clássicos / Luxo)
  "Playfair Display",
  "Cormorant Garamond",
  "Cinzel Decorative",
  "Cinzel",
  "Fraunces",
  "Bodoni Moda",
  "Prata",
  "Italiana",
  "Cardo",
  "DM Serif Display",

  // Sans-Serif (Títulos Streetwear / Bold / Modernos)
  "Outfit",
  "Syne",
  "Space Grotesk",
  "Archivo",
  "Montserrat",
  "Bebas Neue",
  "Oswald",
  "Lexend",
  "Archivo Black",
  "Anton",
  "Kanit",
  "Heebo",
  "Tenor Sans",
  "Julius Sans One",
  "Righteous",
  "Sora",
  "Urbanist",
  "Manrope",

  // Sans-Serif (Corpo de Texto / Legibilidade)
  "Plus Jakarta Sans",
  "Poppins",
  "Inter",
  "Roboto",
  "Lato",
  "Open Sans",
  "Nunito",
  "Fira Sans",
  "Work Sans",
  "DM Sans",
  "Rubik",
  "Quicksand",
  "Josefin Sans",
  "Barlow",
  "Raleway",
  "Albert Sans",
  "Spline Sans",
  "Chivo",

  // Monospace (Conceitual / Tech / Detalhes)
  "Space Mono",
  "Sometype Mono",
];

interface CustomFontItem {
  name: string;
  filename: string;
  url: string;
  format: string;
}

interface DesignSystemFormProps {
  activeCollectionTitle: string;
  initialData: {
    theme: string;
    colors: {
      bg: string;
      accent: string;
      text_primary: string;
      text_secondary: string;
      border: string;
    };
    fonts: {
      title_family: string;
      collection_title_family: string;
      body_family: string;
      title_weight: string;
      body_weight: string;
    };
    effects: {
      border_width: string;
      backdrop_blur: string;
    };
  };
}

export default function DesignSystemForm({
  activeCollectionTitle,
  initialData,
}: DesignSystemFormProps) {
  const [colors, setColors] = useState(initialData.colors);
  const [fonts, setFonts] = useState({
    ...initialData.fonts,
    collection_title_family: initialData.fonts.collection_title_family || "Geostar",
  });
  const [effects, setEffects] = useState(initialData.effects);
  const [saving, setSaving] = useState(false);
  const [installingFont, setInstallingFont] = useState(false);
  const [customFonts, setCustomFonts] = useState<CustomFontItem[]>([]);
  const [status, setStatus] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });

  // Cards horizontais retráteis em 100% largura (todos recolhidos por padrão)
  const [openColors, setOpenColors] = useState(false);
  const [openTypography, setOpenTypography] = useState(false);

  // Dropdown customizado com preview instantâneo no :hover (sem precisar clicar)
  const [collectionFontMenuOpen, setCollectionFontMenuOpen] = useState(false);
  const [hoveredCollectionFont, setHoveredCollectionFont] = useState<string | null>(null);
  const loadedFontsRef = React.useRef<Set<string>>(new Set(["Exotc350"]));
  const fontDropdownRef = React.useRef<HTMLDivElement | null>(null);

  const previewCollectionFont = hoveredCollectionFont || fonts.collection_title_family;

  const allFontsList = React.useMemo(() => {
    const customNames = customFonts.map((f) => f.name);
    return Array.from(new Set(["Exotc350", ...customNames, ...GOOGLE_FONTS]));
  }, [customFonts]);

  // Injeta @font-face ao vivo para qualquer fonte customizada instalada
  const injectCustomFontFaces = (list: CustomFontItem[]) => {
    const styleId = "ava-custom-fonts-live";
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = styleId;
      document.head.appendChild(el);
    }
    el.textContent = list
      .map(
        (f) =>
          `@font-face { font-family: "${f.name.replace(/"/g, "")}"; src: url("${f.url}") format("${f.format || "truetype"}"); font-display: swap; }`
      )
      .join("\n");
    list.forEach((f) => loadedFontsRef.current.add(f.name));
  };

  useEffect(() => {
    fetch("/api/fonts", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.fonts)) {
          setCustomFonts(d.fonts);
          injectCustomFontFaces(d.fonts);
        }
      })
      .catch(() => {});
  }, []);

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    if (!collectionFontMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (fontDropdownRef.current && !fontDropdownRef.current.contains(e.target as Node)) {
        setCollectionFontMenuOpen(false);
        setHoveredCollectionFont(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [collectionFontMenuOpen]);

  // Carrega dinamicamente cada fonte Google sob demanda e mantém em cache no <head>
  const ensureGoogleFontLoaded = (fontName: string) => {
    if (!fontName || loadedFontsRef.current.has(fontName)) return;
    loadedFontsRef.current.add(fontName);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/ /g, "+")}:wght@300;400;600;700&display=swap`;
    document.head.appendChild(link);
  };

  useEffect(() => {
    ensureGoogleFontLoaded(fonts.title_family);
    ensureGoogleFontLoaded(fonts.collection_title_family);
    ensureGoogleFontLoaded(fonts.body_family);
    if (hoveredCollectionFont) {
      ensureGoogleFontLoaded(hoveredCollectionFont);
    }
  }, [fonts.title_family, fonts.collection_title_family, fonts.body_family, hoveredCollectionFont]);

  const handleInstallCustomFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setInstallingFont(true);
    setStatus({ type: null, message: "" });
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/fonts", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setStatus({ type: "error", message: data.error || "Erro ao instalar fonte." });
        return;
      }
      if (Array.isArray(data.fonts)) {
        setCustomFonts(data.fonts);
        injectCustomFontFaces(data.fonts);
      }
      if (data.font?.name) {
        setFonts((prev) => ({ ...prev, collection_title_family: data.font.name }));
      }
      setStatus({
        type: "success",
        message: `${data.message} Clique em "Salvar Design System" para publicar na vitrine.`,
      });
    } catch {
      setStatus({ type: "error", message: "Erro de conexão ao instalar fonte." });
    } finally {
      setInstallingFont(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: null, message: "" });

    try {
      const result = await saveDesignSystem({
        colors,
        fonts,
        effects,
      });

      if (result.success) {
        setStatus({
          type: "success",
          message:
            "Design System salvo com sucesso! As cores e fontes (incluindo o título das coleções) já estão ativas na vitrine.",
        });
      }
    } catch (err: any) {
      setStatus({
        type: "error",
        message: err?.message || "Erro ao salvar configurações do Design System.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
      {status.message && (
        <div
          className={`${styles.alertBanner} ${
            status.type === "error" ? styles.alertBannerDanger : styles.alertBannerSuccess
          }`}
        >
          {status.message}
        </div>
      )}

      {/* =================================================================== */}
      {/* CARD 1 · PALETA DE CORES (100% LARGURA HORIZONTAL RETRÁTIL)         */}
      {/* =================================================================== */}
      <section className={styles.moduleCard}>
        <div
          className={styles.accordionHeaderBar}
          onClick={() => setOpenColors(!openColors)}
        >
          <div className={styles.accordionTitleGroup}>
            <h2 className={styles.cardHeadingNoBorder}>Paleta de Cores</h2>
          </div>

          <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setOpenColors(!openColors)}
              className={`${styles.accordionToggleBtn} ${
                openColors ? styles.accordionToggleBtnOpen : ""
              }`}
              aria-label={openColors ? "Recolher" : "Expandir"}
            >
              {openColors ? "▴" : "▾"}
            </button>
          </div>
        </div>

        {openColors && (
          <div className={styles.accordionBody}>
            <div className={styles.autoGridSmall}>
              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Fundo Principal</label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="color"
                    value={colors.bg.startsWith("#") ? colors.bg : "#FEFCF5"}
                    onChange={(e) => setColors({ ...colors, bg: e.target.value })}
                    style={{ width: "38px", height: "34px", border: "1px solid rgba(0,0,0,0.2)", padding: "2px", cursor: "pointer", background: "#FFF" }}
                  />
                  <input
                    type="text"
                    className={styles.formInput}
                    value={colors.bg}
                    onChange={(e) => setColors({ ...colors, bg: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Cor de Destaque (Acento)</label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="color"
                    value={colors.accent.startsWith("#") ? colors.accent : "#FF4D1C"}
                    onChange={(e) => setColors({ ...colors, accent: e.target.value })}
                    style={{ width: "38px", height: "34px", border: "1px solid rgba(0,0,0,0.2)", padding: "2px", cursor: "pointer", background: "#FFF" }}
                  />
                  <input
                    type="text"
                    className={styles.formInput}
                    value={colors.accent}
                    onChange={(e) => setColors({ ...colors, accent: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Texto Principal</label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="color"
                    value={colors.text_primary.startsWith("#") ? colors.text_primary : "#111111"}
                    onChange={(e) => setColors({ ...colors, text_primary: e.target.value })}
                    style={{ width: "38px", height: "34px", border: "1px solid rgba(0,0,0,0.2)", padding: "2px", cursor: "pointer", background: "#FFF" }}
                  />
                  <input
                    type="text"
                    className={styles.formInput}
                    value={colors.text_primary}
                    onChange={(e) => setColors({ ...colors, text_primary: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Texto Secundário</label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="color"
                    value={colors.text_secondary.startsWith("#") ? colors.text_secondary : "#666666"}
                    onChange={(e) => setColors({ ...colors, text_secondary: e.target.value })}
                    style={{ width: "38px", height: "34px", border: "1px solid rgba(0,0,0,0.2)", padding: "2px", cursor: "pointer", background: "#FFF" }}
                  />
                  <input
                    type="text"
                    className={styles.formInput}
                    value={colors.text_secondary}
                    onChange={(e) => setColors({ ...colors, text_secondary: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Borda / Divisor</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={colors.border}
                  onChange={(e) => setColors({ ...colors, border: e.target.value })}
                  placeholder="Ex: rgba(0, 0, 0, 0.12)"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =================================================================== */}
      {/* CARD 2 · TIPOGRAFIA & EFEITOS (100% LARGURA HORIZONTAL RETRÁTIL)    */}
      {/* =================================================================== */}
      <section className={styles.moduleCard}>
        <div
          className={styles.accordionHeaderBar}
          onClick={() => setOpenTypography(!openTypography)}
        >
          <div className={styles.accordionTitleGroup}>
            <h2 className={styles.cardHeadingNoBorder}>Tipografia &amp; Efeitos</h2>
          </div>

          <div className={styles.accordionRightGroup} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setOpenTypography(!openTypography)}
              className={`${styles.accordionToggleBtn} ${
                openTypography ? styles.accordionToggleBtnOpen : ""
              }`}
              aria-label={openTypography ? "Recolher" : "Expandir"}
            >
              {openTypography ? "▴" : "▾"}
            </button>
          </div>
        </div>

        {openTypography && (
          <div className={styles.accordionBody}>
            {/* Controle dedicado com preview no :hover + Prévia ao Vivo com o nome real da Vitrine Ativa */}
            <div className={styles.innerCard} style={{ marginBottom: "14px" }}>
              <div className={styles.autoGridSmall} style={{ alignItems: "start" }}>
                <div
                  ref={fontDropdownRef}
                  style={{ position: "relative" }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const currentFont = hoveredCollectionFont || fonts.collection_title_family;
                      const curIdx = Math.max(0, allFontsList.indexOf(currentFont));
                      const delta = e.key === "ArrowDown" ? 1 : -1;
                      const nextIdx = (curIdx + delta + allFontsList.length) % allFontsList.length;
                      const nextFont = allFontsList[nextIdx];
                      ensureGoogleFontLoaded(nextFont);
                      setFonts((prev) => ({ ...prev, collection_title_family: nextFont }));
                      setHoveredCollectionFont(null);
                      const el = fontDropdownRef.current?.querySelector(
                        `[data-font-option="${nextFont.replace(/"/g, "")}"]`
                      );
                      if (el && "scrollIntoView" in el) {
                        (el as HTMLElement).scrollIntoView({ block: "nearest" });
                      }
                    } else if (e.key === "Enter" || e.key === "Escape") {
                      if (collectionFontMenuOpen) {
                        e.preventDefault();
                        setCollectionFontMenuOpen(false);
                        setHoveredCollectionFont(null);
                      }
                    }
                  }}
                >
                  <label className={styles.formLabel}>
                    Fonte do Título das Coleções (Mouse ou Setas ↑ ↓)
                  </label>
                  <button
                    type="button"
                    onClick={() => setCollectionFontMenuOpen((v) => !v)}
                    className={styles.formSelect}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      textAlign: "left",
                      cursor: "pointer",
                      width: "100%",
                    }}
                  >
                    <span>{fonts.collection_title_family}</span>
                    <span style={{ fontSize: "11px", opacity: 0.7 }}>
                      {collectionFontMenuOpen ? "▴" : "▾"}
                    </span>
                  </button>

                  {collectionFontMenuOpen && (
                    <div
                      onMouseLeave={() => setHoveredCollectionFont(null)}
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        marginTop: "4px",
                        maxHeight: "280px",
                        overflowY: "auto",
                        background: "#F5F5F8",
                        border: "1px solid rgba(0, 0, 0, 0.28)",
                        borderRadius: "3px",
                        boxShadow: "0 10px 26px rgba(0, 0, 0, 0.18)",
                        zIndex: 50,
                      }}
                    >
                      {allFontsList.map((font) => {
                        const isSelected = fonts.collection_title_family === font;
                        const isHovered = hoveredCollectionFont === font;
                        const isCustom =
                          font === "Exotc350" || customFonts.some((cf) => cf.name === font);
                        return (
                          <button
                            key={`col-${font}`}
                            data-font-option={font.replace(/"/g, "")}
                            type="button"
                            onMouseEnter={() => {
                              ensureGoogleFontLoaded(font);
                              setHoveredCollectionFont(font);
                            }}
                            onClick={() => {
                              setFonts({ ...fonts, collection_title_family: font });
                              setHoveredCollectionFont(null);
                              setCollectionFontMenuOpen(false);
                            }}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              width: "100%",
                              padding: "7px 11px",
                              border: "none",
                              borderBottom: "1px solid rgba(0, 0, 0, 0.06)",
                              background: isSelected
                                ? "rgba(220, 38, 38, 0.14)"
                                : isHovered
                                ? "rgba(0, 0, 0, 0.07)"
                                : "transparent",
                              color: isSelected ? "#991B1B" : "#1D1D1F",
                              fontWeight: isSelected ? 700 : 400,
                              fontSize: "12.5px",
                              textAlign: "left",
                              cursor: "pointer",
                            }}
                          >
                            <span>
                              {font}
                              {isCustom && (
                                <span style={{ fontSize: "10px", opacity: 0.65, marginLeft: "6px" }}>
                                  (AVA)
                                </span>
                              )}
                            </span>
                            {isSelected && <span style={{ fontSize: "11px" }}>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <label
                    className={styles.btnSecondary}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: "8px",
                      width: "100%",
                      cursor: installingFont ? "wait" : "pointer",
                      fontSize: "11.5px",
                    }}
                    title="Envie arquivos .ttf, .otf, .woff ou .woff2 da coleção do Tripoint"
                  >
                    {installingFont ? "Instalando fonte..." : "+ Instalar Fonte (.ttf / .otf / .woff2)"}
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      disabled={installingFont}
                      onChange={handleInstallCustomFont}
                      style={{ display: "none" }}
                    />
                  </label>
                </div>

                <div
                  style={{
                    gridColumn: "span 2",
                    background: "#FEFCF5",
                    border: "1px solid rgba(0, 0, 0, 0.12)",
                    padding: "16px 20px",
                    textAlign: "center",
                    borderRadius: "3px",
                  }}
                >
                  <div style={{ fontSize: "10.5px", color: "#6E6E73", marginBottom: "6px" }}>
                    Vitrine Ativa —{" "}
                    <strong>{previewCollectionFont}</strong>
                    {hoveredCollectionFont && hoveredCollectionFont !== fonts.collection_title_family
                      ? " (pré-visualização ao passar o mouse · clique para aplicar)"
                      : " (selecionada)"}
                  </div>
                  <div
                    style={{
                      fontFamily: `"${previewCollectionFont}", serif`,
                      fontSize: "34px",
                      fontWeight: 400,
                      letterSpacing: "2px",
                      color: "#000000",
                      lineHeight: 1.2,
                    }}
                  >
                    {activeCollectionTitle}
                  </div>
                </div>
              </div>
            </div>

            {/* Demais controles de Tipografia e Efeitos em grid horizontal */}
            <div className={styles.autoGridSmall}>
              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Fonte de Títulos Gerais</label>
                <select
                  className={styles.formSelect}
                  value={fonts.title_family}
                  onChange={(e) => setFonts({ ...fonts, title_family: e.target.value })}
                >
                  {GOOGLE_FONTS.map((font) => (
                    <option key={`title-${font}`} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Peso dos Títulos</label>
                <select
                  className={styles.formSelect}
                  value={fonts.title_weight}
                  onChange={(e) => setFonts({ ...fonts, title_weight: e.target.value })}
                >
                  <option value="300">Light (300)</option>
                  <option value="400">Regular (400)</option>
                  <option value="600">Semi-Bold (600)</option>
                  <option value="700">Bold (700)</option>
                  <option value="800">Extra-Bold (800)</option>
                </select>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Fonte do Corpo / UI</label>
                <select
                  className={styles.formSelect}
                  value={fonts.body_family}
                  onChange={(e) => setFonts({ ...fonts, body_family: e.target.value })}
                >
                  {GOOGLE_FONTS.map((font) => (
                    <option key={`body-${font}`} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Peso do Corpo</label>
                <select
                  className={styles.formSelect}
                  value={fonts.body_weight}
                  onChange={(e) => setFonts({ ...fonts, body_weight: e.target.value })}
                >
                  <option value="200">Extra-Light (200)</option>
                  <option value="300">Light (300)</option>
                  <option value="400">Regular (400)</option>
                  <option value="500">Medium (500)</option>
                </select>
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Espessura das Bordas</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={effects.border_width}
                  onChange={(e) => setEffects({ ...effects, border_width: e.target.value })}
                  placeholder="Ex: 1px"
                />
              </div>

              <div className={styles.innerCard}>
                <label className={styles.formLabel}>Desfoque (Backdrop Blur)</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={effects.backdrop_blur}
                  onChange={(e) => setEffects({ ...effects, backdrop_blur: e.target.value })}
                  placeholder="Ex: 12px"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* BARRA DE SALVAMENTO EM 100% LARGURA */}
      <section className={styles.moduleCard}>
        <div className={styles.flexRowBetween}>
          <span className={styles.textBodySmall}>
            As alterações afetam em tempo real as variáveis CSS globais, Google Fonts e o título das coleções na Vitrine Pública (`/`).
          </span>
          <button
            type="submit"
            disabled={saving}
            className={styles.btnPrimary}
          >
            {saving ? "Salvando na Vitrine..." : "Salvar Design System"}
          </button>
        </div>
      </section>
    </form>
  );
}
