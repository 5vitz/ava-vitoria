"use client";

import React, { useState, useEffect } from "react";
import { saveDesignSystem } from "./actions";
import styles from "../admin-cockpit.module.css";

// Seleção cirúrgica de fontes do Google Fonts (incluindo todas as fontes display/coleções da AVA)
const GOOGLE_FONTS = [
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

interface DesignSystemFormProps {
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

export default function DesignSystemForm({ initialData }: DesignSystemFormProps) {
  const [colors, setColors] = useState(initialData.colors);
  const [fonts, setFonts] = useState({
    ...initialData.fonts,
    collection_title_family: initialData.fonts.collection_title_family || "Geostar",
  });
  const [effects, setEffects] = useState(initialData.effects);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });

  // Cards horizontais retráteis em 100% largura (padrão oficial do Cockpit)
  const [openColors, setOpenColors] = useState(true);
  const [openTypography, setOpenTypography] = useState(true);

  // Carrega dinamicamente as fontes escolhidas para preview ao vivo no formulário
  useEffect(() => {
    const linkId = "google-fonts-preview-link";
    let linkElement = document.getElementById(linkId) as HTMLLinkElement;

    if (!linkElement) {
      linkElement = document.createElement("link");
      linkElement.id = linkId;
      linkElement.rel = "stylesheet";
      document.head.appendChild(linkElement);
    }

    const families = Array.from(
      new Set([fonts.title_family, fonts.collection_title_family, fonts.body_family])
    )
      .filter(Boolean)
      .map((f) => `family=${f.replace(/ /g, "+")}:wght@300;400;600;700`)
      .join("&");

    linkElement.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  }, [fonts.title_family, fonts.collection_title_family, fonts.body_family]);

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
            {/* Controle dedicado + Prévia ao Vivo da Fonte do Título das Coleções */}
            <div className={styles.innerCard} style={{ marginBottom: "14px" }}>
              <div className={styles.autoGridSmall} style={{ alignItems: "center" }}>
                <div>
                  <label className={styles.formLabel}>
                    Fonte do Título das Coleções (Vitrine Pública)
                  </label>
                  <select
                    className={styles.formSelect}
                    value={fonts.collection_title_family}
                    onChange={(e) =>
                      setFonts({ ...fonts, collection_title_family: e.target.value })
                    }
                  >
                    {GOOGLE_FONTS.map((font) => (
                      <option key={`col-${font}`} value={font}>
                        {font}
                      </option>
                    ))}
                  </select>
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
                    Pré-visualização do Título da Coleção na Vitrine ({fonts.collection_title_family})
                  </div>
                  <div
                    style={{
                      fontFamily: `"${fonts.collection_title_family}", serif`,
                      fontSize: "32px",
                      fontWeight: 400,
                      letterSpacing: "2px",
                      color: "#000000",
                      lineHeight: 1.2,
                    }}
                  >
                    Coleção Nova Era 2026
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
