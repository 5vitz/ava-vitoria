import type { Metadata } from "next";
import "./globals.css";
import { prisma } from "@/lib/db";
import { CartProvider } from "@/lib/cartContext";
import { AudioProvider } from "@/lib/audioContext";
import Header from "@/app/components/Header";
import Footer from "@/app/components/Footer";
import CartDrawer from "@/app/components/CartDrawer";
import SiteLockGate from "@/app/components/SiteLockGate";
import { getSiteLockConfig } from "@/lib/siteLockActions";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AVA Sem Limites — Streetwear Conceitual",
  description: "AVA Sem Limites — Marca conceitual de streetwear nascida em Vitória, ES.",
};

// Fallback de configurações estéticas caso o banco esteja inacessível ou sem dados
const defaultSettings = {
  theme: "light",
  colors: {
    bg: "#C0C0C5",
    accent: "#FF4D1C",
    text_primary: "#000000",
    text_secondary: "#666666",
    border: "rgba(0, 0, 0, 0.1)",
  },
  fonts: {
    title_family: "Outfit",
    collection_title_family: "Geostar",
    body_family: "Plus Jakarta Sans",
    title_weight: "700",
    body_weight: "300",
  },
  effects: {
    border_width: "1px",
    backdrop_blur: "12px",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let config = defaultSettings;

  let customFonts: Array<{ name: string; url: string; format: string }> = [];
  let footerBrand = {
    brandName: "AVA Sem Limites",
    legalName: "AVA Sem Limites",
    cnpj: "55.197.681/0001-11",
    location: "Vitória · Espírito Santo - Brasil",
  };

  try {
    const [settings, customFontsRow, companyDocsRow] = await Promise.all([
      prisma.siteSettings.findUnique({
        where: {
          config_key: "design_system",
        },
      }),
      prisma.siteSettings.findUnique({
        where: {
          config_key: "ava_custom_fonts_v1",
        },
      }),
      prisma.siteSettings.findUnique({
        where: {
          config_key: "ava_company_documents_v1",
        },
      }),
    ]);

    if (companyDocsRow?.config_value && typeof companyDocsRow.config_value === "object") {
      const c = companyDocsRow.config_value as Record<string, unknown>;
      const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
      if (str(c.nomeFantasia)) footerBrand.brandName = str(c.nomeFantasia);
      if (str(c.razaoSocial)) footerBrand.legalName = str(c.razaoSocial);
      else if (str(c.nomeFantasia)) footerBrand.legalName = str(c.nomeFantasia);
      if (str(c.cnpj)) footerBrand.cnpj = str(c.cnpj);
      if (str(c.cidadeUf)) footerBrand.location = `${str(c.cidadeUf)} - Brasil`;
    }

    if (settings) {
      const dbVal = settings.config_value as Partial<typeof defaultSettings>;
      config = {
        ...defaultSettings,
        ...dbVal,
        colors: { ...defaultSettings.colors, ...(dbVal.colors || {}) },
        fonts: { ...defaultSettings.fonts, ...(dbVal.fonts || {}) },
        effects: { ...defaultSettings.effects, ...(dbVal.effects || {}) },
      };
    }

    if (customFontsRow?.config_value && Array.isArray(customFontsRow.config_value)) {
      customFonts = customFontsRow.config_value as Array<{ name: string; url: string; format: string }>;
    }
  } catch (error) {
    console.error("Erro ao carregar design system do banco, usando fallback:", error);
  }

  const localFontNames = new Set(["exotc350", ...customFonts.map((f) => f.name.toLowerCase())]);

  // Sanitizar os nomes das fontes para a URL do Google Fonts (ignorando fontes locais/instaladas)
  const titleFontFamily = config.fonts.title_family || "Outfit";
  const collectionTitleFontFamily = config.fonts.collection_title_family || "Geostar";
  const bodyFontFamily = config.fonts.body_family || "Plus Jakarta Sans";

  const dynamicGoogleFamilies: string[] = [];
  if (!localFontNames.has(titleFontFamily.toLowerCase())) {
    dynamicGoogleFamilies.push(`family=${titleFontFamily.replace(/ /g, "+")}:wght@400;600;700;800`);
  }
  if (!localFontNames.has(collectionTitleFontFamily.toLowerCase())) {
    dynamicGoogleFamilies.push(`family=${collectionTitleFontFamily.replace(/ /g, "+")}:wght@400;600;700`);
  }
  if (!localFontNames.has(bodyFontFamily.toLowerCase())) {
    dynamicGoogleFamilies.push(`family=${bodyFontFamily.replace(/ /g, "+")}:wght@200;300;400;500`);
  }

  const googleFontsUrl = `https://fonts.googleapis.com/css2?${dynamicGoogleFamilies.join("&")}${dynamicGoogleFamilies.length ? "&" : ""}family=Gruppo&family=Syncopate:wght@700&family=Unbounded:wght@700;900&family=Stardos+Stencil:wght@400&family=Rubik+Spray+Paint&family=Rock+Salt&family=WindSong:wght@400;500&family=Raleway+Dots&family=Sedgwick+Ave+Display&family=Geostar&display=swap`;

  const customFontFaceCss = customFonts
    .map(
      (f) => `
          @font-face {
            font-family: "${f.name.replace(/"/g, "")}";
            src: url("${f.url}") format("${f.format || "truetype"}");
            font-weight: normal;
            font-style: normal;
            font-display: swap;
          }`
    )
    .join("\n");

  // Construção da textura Halftone de retícula clássica em 45 graus (staggered 8x8 grid)
  const isLightTheme = config.theme === "light" || config.colors.bg.toLowerCase() === "#ffffff";
  const dotColor = "#000000";
  const encodedDotColor = dotColor.replace("#", "%23");
  const dotOpacity = isLightTheme ? "0.05" : "0.5";
  const svgHalftone = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Ccircle cx='0' cy='0' r='0.6' fill='${encodedDotColor}' opacity='${dotOpacity}'/%3E%3Ccircle cx='8' cy='0' r='0.6' fill='${encodedDotColor}' opacity='${dotOpacity}'/%3E%3Ccircle cx='0' cy='8' r='0.6' fill='${encodedDotColor}' opacity='${dotOpacity}'/%3E%3Ccircle cx='8' cy='8' r='0.6' fill='${encodedDotColor}' opacity='${dotOpacity}'/%3E%3Ccircle cx='4' cy='4' r='0.6' fill='${encodedDotColor}' opacity='${dotOpacity}'/%3E%3C/svg%3E`;

  const lockConfig = await getSiteLockConfig();
  const cookieStore = await cookies();
  const unlockedCookie = cookieStore.get("ava_site_unlocked")?.value;
  const hasValidCookie = unlockedCookie === lockConfig.password;

  return (
    <html lang="pt-BR">
      <head>
        {/* Pré-conexões recomendadas para melhorar performance de fontes */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        
        {/* Importação dinâmica das fontes salvas no banco */}
        <link rel="stylesheet" href={googleFontsUrl} />

        {/* Injeção em tempo real das variáveis CSS estéticas da Alma da marca + fontes instaladas */}
        <style dangerouslySetInnerHTML={{ __html: `
          ${customFontFaceCss}
          :root {
            --color-bg: ${config.colors.bg};
            --color-accent: ${config.colors.accent};
            --color-text-primary: ${config.colors.text_primary};
            --color-text-secondary: ${config.colors.text_secondary};
            --color-border: ${config.colors.border};
            --font-title: "${titleFontFamily}", sans-serif;
            --font-collection-title: "${collectionTitleFontFamily}", serif;
            --font-body: "${bodyFontFamily}", sans-serif;
            --font-title-weight: ${config.fonts.title_weight || "700"};
            --font-body-weight: ${config.fonts.body_weight || "300"};
            --backdrop-blur: ${config.effects.backdrop_blur || "12px"};
            --border-width: ${config.effects.border_width || "1px"};
          }
          
          body {
            ${!isLightTheme ? `
              background-image: url("${svgHalftone}");
              background-size: 8px 8px;
              background-position: 0 0, 4px 4px;
              background-attachment: fixed;
            ` : ""}
          }
        `}} />
      </head>
      <body>
        <AudioProvider>
          <CartProvider>
            <SiteLockGate
              isLocked={lockConfig.isLocked}
              hasValidCookie={hasValidCookie}
            >
              <Header />
              {children}
              <Footer
                brandName={footerBrand.brandName}
                legalName={footerBrand.legalName}
                cnpj={footerBrand.cnpj}
                location={footerBrand.location}
              />
              <CartDrawer />
            </SiteLockGate>
          </CartProvider>
        </AudioProvider>
      </body>
    </html>
  );
}
