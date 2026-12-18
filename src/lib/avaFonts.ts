export interface CustomFontItem {
  name: string;
  filename: string;
  url: string;
  format: string;
}

// Seleção cirúrgica de fontes (mesma curadoria do Design System: Exotc350 oficial AVA + Display + Serif + Sans + Mono)
export const AVA_CURATED_FONTS: string[] = [
  // Fonte Oficial da Marca AVA
  'Exotc350',

  // Display / Conceituais
  'Geostar',
  'Gruppo',
  'Syncopate',
  'Unbounded',
  'Stardos Stencil',
  'Rubik Spray Paint',
  'Rock Salt',
  'WindSong',
  'Raleway Dots',
  'Sedgwick Ave Display',

  // Serif (Expressivas / Editoriais / Luxo / Collegiate)
  'Bevan',
  'Roboto Slab',
  'Playfair Display',
  'Cormorant Garamond',
  'Cinzel Decorative',
  'Cinzel',
  'Fraunces',
  'Bodoni Moda',
  'Prata',
  'Italiana',
  'Cardo',
  'DM Serif Display',

  // Sans-Serif (Streetwear / Bold / Modernas)
  'Outfit',
  'Syne',
  'Space Grotesk',
  'Archivo',
  'Montserrat',
  'Bebas Neue',
  'Oswald',
  'Lexend',
  'Archivo Black',
  'Anton',
  'Kanit',
  'Heebo',
  'Tenor Sans',
  'Julius Sans One',
  'Righteous',
  'Sora',
  'Urbanist',
  'Manrope',

  // Sans-Serif (Leitura & Minimalismo)
  'Plus Jakarta Sans',
  'Poppins',
  'Inter',
  'Roboto',
  'Lato',
  'Open Sans',
  'Nunito',
  'Fira Sans',
  'Work Sans',
  'DM Sans',
  'Rubik',
  'Quicksand',
  'Josefin Sans',
  'Barlow',
  'Raleway',
  'Albert Sans',
  'Spline Sans',
  'Chivo',

  // Monospace (Conceitual / Tech / Manifesto)
  'Space Mono',
  'Sometype Mono',
];
