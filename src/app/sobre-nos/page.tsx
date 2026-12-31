import React from "react";
import Image from "next/image";
import styles from "./page.module.css";

const muralImages = Array.from(
  { length: 32 },
  (_, i) => `/imagens/mural/mural_${i + 1}.png`
);

// Os 12 Capítulos do Mural AVA (Cards Divisores estilo Cinema Mudo · Década de 1920)
const CHAPTER_CARDS: Record<number, string> = {
  0: "Tudo começou há 20 anos, quando cinco amigos de regiões diferentes do Brasil se juntaram para fazer uma viagem de férias em um clássico verão canarinho. O destino era a famosa praia da Guarda do Embaú, em Santa Catarina. Motivados pela amizade, esses amigos sentiram a necessidade de criar algo que representasse esse sentimento. Eles nomearam de “AVANOWRES”. O nome era muito grande para escrever no bico da prancha — tiveram que abreviar, e assim surgiu a AVA...",
  2: "Antes de voltarem para casa, os amigos fizeram uma promessa: o sentimento AVANOWRES não se perderia, seria então uma conexão para o resto da vida — e isso transformou aquelas pessoas. Quando um dos integrantes chegou em casa com aquela história, todos à sua volta perceberam a força do que tinha sido criado. O sentimento de pertencimento e acolhimento era tão forte que outras pessoas começaram a se identificar e querer fazer parte desse grupo. A ideia começou a se espalhar e, para onde essas pessoas fossem, em tudo tinha AVA...",
  4: "É claro, como em tudo tinha AVA... também precisava ter AVA nas roupas, e de uma forma quase inocente surgem as primeiras peças da marca — muito mais pela necessidade de se expressar, de se identificar e de fazer parte de algo. O sentimento da amizade é muito poderoso, e as primeiras peças surgem com o intuito de representar um sentimento que não tem limites.",
  6: "Com o passar do tempo, esse grupo se fortaleceu e começou a desenvolver projetos e ideias com a proposta e filosofia AVANOWRES. O sentimento, por si só, foi catalisador para tudo que estaria por vir até os dias de hoje — e, mais uma vez, a amizade abriu portas sem limites.",
  11: "Sim!!! Fizemos filmes, clipes e eventos de maneira autoral e quase totalmente gratuita e, com o passar do tempo, o grupo foi ganhando notoriedade. As pessoas começaram a questionar o sentido da abreviação AVA... A explicação não era óbvia, então um dos integrantes começou a pensar sobre isso: como sintetizar o sentimento AVANOWRES e ressignificar o sentido da abreviação AVA...? Fazer isso sem perder a essência era algo difícil, mas, inspirado pelo sentimento, surge a matriz do vocabulário verbal: ATITUDE · VALORIZAÇÃO · AMIZADE.",
  16: "A essência sempre foi o sentimento — é impressionante contar essa história, pois é isso que atraía as pessoas. Foi exatamente por isso que um novo integrante se juntou ao grupo; sua intensidade fez dele um elo forte da corrente. Na verdade, ele já vivia essa essência antes de tudo: amizade para ele sempre foi coisa séria, e esse cara fortaleceu ainda mais os laços de amizade do grupo.",
  18: "A alegria de fazer parte de algo maior do que si mesmo sempre foi muito sincera — nisso consiste a força, identidade e originalidade. Uma vontade de se expressar tão forte que as pessoas começaram a se tatuar; assim a promessa de vínculo eterno estaria marcada e jamais seria esquecida. O sentimento de fazer parte de um grupo já não era o bastante: já era hora de virarmos uma família.",
  19: "A AVA... não nasceu com o propósito de ser uma marca, isso foi acontecendo automaticamente. Nenhum de nós tinha o foco em transformar isso em um verdadeiro negócio, e sinceramente isso não importava: fizemos muitas coisas e percebemos que não precisávamos de nenhuma marca para existir. Nossa capacidade de reunir pessoas com objetivos em comum, pessoas dispostas a colaborar mutuamente entre si sem expectativa de retorno — esse é o sentimento AVANOWRES, AVA... ORIGINAL!",
  20: "O tempo passou e com isso vieram mudanças; as escolhas pessoais de cada indivíduo fizeram com que cada um traçasse seu próprio caminho. Para nenhum deles a distância importava, pois a promessa de união e amizade estava mantida e já não havia necessidade de se expressar — apenas o sentimento já era o bastante. Aquelas pessoas estavam marcadas, não somente em tatuagem: eram marcas de espírito, marcas de sangue. Com isso, a produção de roupas e acessórios foi interrompida, mas a família foi formada e ficou mais forte — mesmo de longe, sempre presente e por perto.",
  22: "Você sabe o que é ter um amigo de verdade? Nós sabemos: é champanhe na chegada, tapete vermelho e foguete 12 tiros; a certeza de que não estamos sozinhos na vida independente de qualquer coisa; o sentimento de voltar para a base e ter certeza de que ela é sólida e vitalícia. Até aqui essa história está perfeita, mas a vida cria uma falsa sensação de controle e, em uma triste fatalidade, leva prematuramente o melhor de nós.",
  26: "Dizem que guerreiros não morrem — eles mudam de armadura ao completar sua missão. Confesso que eu realmente não queria estar contando essa história; é difícil aceitar e ter que continuar, mas Guru sempre foi continuidade e, antes de partir, fez uma grande mudança em nossa filosofia. Mesmo parecendo simples, ele de alguma forma já sabia, e por isso nos uniu ainda mais quando dizia: “Estamos juntos ATÉ DEPOIS DO FIM!!!”",
  28: "Esse é o real motivo de termos chegado até aqui: estamos todos ligados por um sentimento que é original, sem limites e até depois do fim. Isso nos motivou, reacendendo a necessidade de se expressar, com o sentimento aflorado por tantas mudanças. A vida nos ensinou que não temos outra oportunidade; por isso devemos viver com intensidade e, se for para ser feito, tem que ser agora — e dessa vez, se for para fazer, vamos fazer direito, porque isso não é o fim da história e sim o começo, com a faixa preta de um mestre samurai: “LEGENDS NEVER DIE”.",
};

function SilentFilmFrame() {
  return (
    <svg
      viewBox="0 0 1024 574"
      preserveAspectRatio="none"
      className={styles.silentFilmFrame}
      aria-hidden="true"
    >
      <defs>
        {/* Ornamento clássico de canto (Cinema Mudo · Art Nouveau), espelhado nos 4 cantos */}
        <g id="silent-corner" fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
          {/* Espiral e pétalas do canto */}
          <path d="M 38 118 C 28 84, 34 52, 62 34 C 84 20, 118 22, 148 34" strokeWidth="2.1" />
          <path d="M 48 106 C 42 80, 48 56, 70 42 C 90 30, 114 32, 136 42" strokeWidth="1.2" opacity="0.88" />
          {/* Flor estilizada no vértice */}
          <path d="M 62 48 C 46 38, 42 22, 58 24 C 66 25, 68 38, 62 48 Z" strokeWidth="1.6" />
          <path d="M 62 48 C 72 30, 90 24, 88 38 C 86 46, 72 48, 62 48 Z" strokeWidth="1.6" />
          <path d="M 62 48 C 44 52, 34 68, 46 74 C 54 78, 60 62, 62 48 Z" strokeWidth="1.6" />
          <path d="M 62 48 C 78 52, 88 64, 78 72 C 70 76, 64 62, 62 48 Z" strokeWidth="1.4" opacity="0.9" />
          <circle cx="62" cy="48" r="2.6" fill="#FFFFFF" stroke="none" />
          {/* Voluta horizontal superior */}
          <path d="M 148 34 C 166 40, 180 28, 172 20 C 165 14, 154 22, 160 30" strokeWidth="1.6" />
          {/* Voluta vertical lateral */}
          <path d="M 38 118 C 46 138, 30 156, 22 146 C 16 138, 26 128, 34 134" strokeWidth="1.6" />
        </g>

        {/* Broche ornamental central das laterais esquerda e direita */}
        <g id="silent-side-clasp" fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 36 266 C 24 272, 24 282, 36 287 C 24 292, 24 302, 36 308" strokeWidth="1.9" />
          <path d="M 36 274 C 46 278, 46 296, 36 300" strokeWidth="1.5" />
          <circle cx="36" cy="287" r="2.5" fill="#FFFFFF" stroke="none" />
        </g>
      </defs>

      {/* Moldura externa fina contínua */}
      <rect
        x="18"
        y="16"
        width="988"
        height="542"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1"
        opacity="0.32"
      />

      {/* Linhas horizontais principais (topo e base) conectando os cantos */}
      <line x1="176" y1="30" x2="848" y2="30" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="210" y1="36" x2="814" y2="36" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.7" />
      <line x1="176" y1="544" x2="848" y2="544" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="210" y1="538" x2="814" y2="538" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.7" />

      {/* Linhas verticais suaves conectando os cantos ao broche lateral */}
      <line x1="36" y1="150" x2="36" y2="262" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />
      <line x1="36" y1="312" x2="36" y2="424" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />
      <line x1="988" y1="150" x2="988" y2="262" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />
      <line x1="988" y1="312" x2="988" y2="424" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.88" />

      {/* 4 cantos perfeitamente simétricos */}
      <use href="#silent-corner" />
      <use href="#silent-corner" transform="translate(1024, 0) scale(-1, 1)" />
      <use href="#silent-corner" transform="translate(0, 574) scale(1, -1)" />
      <use href="#silent-corner" transform="translate(1024, 574) scale(-1, -1)" />

      {/* Broches laterais esquerdo e direito */}
      <use href="#silent-side-clasp" />
      <use href="#silent-side-clasp" transform="translate(1024, 0) scale(-1, 1)" />
    </svg>
  );
}

export default function SobreNos() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.sectionHeader}>
          <h1 className={styles.sectionTitle}>Mural Ava</h1>
          <p className={styles.sectionSubtitle}>
            A nossa história registrada nas ruas, na música, no skate e na comunidade.
          </p>
        </div>

        <div className={styles.boardsStack}>
          {muralImages.map((src, index) => {
            const chapterText = CHAPTER_CARDS[index];
            if (chapterText) {
              return (
                <figure
                  key={src}
                  className={`${styles.boardItem} ${styles.chapterBoard}`}
                >
                  <SilentFilmFrame />
                  <p className={styles.chapterText}>{chapterText}</p>
                </figure>
              );
            }

            return (
              <figure key={src} className={styles.boardItem}>
                <Image
                  src={src}
                  alt={`Mural AVA Sem Limites — Prancha ${index + 1}`}
                  width={1024}
                  height={574}
                  sizes="100vw"
                  className={styles.boardImage}
                  priority={index < 2}
                />
              </figure>
            );
          })}
        </div>
      </main>
    </div>
  );
}
