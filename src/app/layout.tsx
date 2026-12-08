import type { Metadata } from "next";
import "./globals.css";
import { prisma } from "@/lib/db";
import { CartProvider } from "@/lib/cartContext";
import { AudioProvider } from "@/lib/audioContext";
import Header from "@/app/components/Header";
import CartDrawer from "@/app/components/CartDrawer";
import SiteLockGate from "@/app/components/SiteLockGate";
import { getSiteLockConfig } from "@/lib/siteLockActions";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AVA Vitória — Streetwear de Luxo",
  description: "Marca conceitual de streetwear inspirada na cultura urbana de Vitória.",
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

  try {
    const settings = await prisma.siteSettings.findUnique({
      where: {
        config_key: "design_system",
      },
    });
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
  } catch (error) {
    console.error("Erro ao carregar design system do banco, usando fallback:", error);
  }

  // Sanitizar os nomes das fontes para a URL do Google Fonts
  const titleFontFamily = config.fonts.title_family || "Outfit";
  const collectionTitleFontFamily = config.fonts.collection_title_family || "Geostar";
  const bodyFontFamily = config.fonts.body_family || "Plus Jakarta Sans";
  
  const titleFontUrl = titleFontFamily.replace(/ /g, "+");
  const collectionTitleFontUrl = collectionTitleFontFamily.replace(/ /g, "+");
  const bodyFontUrl = bodyFontFamily.replace(/ /g, "+");
  const googleFontsUrl = `https://fonts.googleapis.com/css2?family=${titleFontUrl}:wght@400;600;700;800&family=${collectionTitleFontUrl}:wght@400;600;700&family=${bodyFontUrl}:wght@200;300;400;500&family=Gruppo&family=Syncopate:wght@700&family=Unbounded:wght@700;900&family=Stardos+Stencil:wght@400&family=Rubik+Spray+Paint&family=Rock+Salt&family=WindSong:wght@400;500&family=Raleway+Dots&family=Sedgwick+Ave+Display&family=Geostar&display=swap`;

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

        {/* Injeção em tempo real das variáveis CSS estéticas da Alma da marca */}
        <style dangerouslySetInnerHTML={{ __html: `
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
              <CartDrawer />
            </SiteLockGate>
          </CartProvider>
        </AudioProvider>
      </body>
    </html>
  );
}
