import { prisma } from '@/lib/db';

export const TYPOGRAPHIC_KB_KEY = 'ava_typographic_kb_v1';

export interface ApprovedPhraseEntry {
  id: string;
  frontText: string;
  backText: string;
  rationale: string;
  collectionName: string;
  createdAt: string;
}

export interface TypographicKnowledgeBase {
  brandHistory: string;
  philosophyPillars: string;
  antiPhilosophy: string;
  muralIndexSummary: string;
  muralIndexedAt: string | null;
  muralImagesCount: number;
  collectionNotes: string;
  approvedPhrases: ApprovedPhraseEntry[];
  updatedAt: string;
}

export const DEFAULT_TYPOGRAPHIC_KB: TypographicKnowledgeBase = {
  brandHistory: `AVA Sem Limites (AVA Vitória) — mais de 20 anos de caminhada nascida em Vitória (ES), forjada nas ruas, na música, no skate, na arte independente e na comunidade real.
A AVA atravessou décadas preservando sua autenticidade: não nasceu em agência de publicidade nem para seguir algoritmo; nasceu de pessoas reais, encontros reais, noites, praias, concreto, som e amizade duradoura.
Hoje entra em sua Nova Era como marca autoral de moda consciente e Print-on-Demand (estética da subtração: menos ruído, mais verdade e permanência).`,
  philosophyPillars: `- ATITUDE: coragem silenciosa de ser quem se é, caminhar fora do roteiro pronto e sustentar as próprias escolhas.
- VALORIZAÇÃO: enxergar grandeza nas pessoas, no tempo vivido, no que é feito com alma e no que atravessa os anos sem perder sentido.
- AMIZADE: lealdade, comunidade, pertencimento verdadeiro — ninguém atravessa a cidade ou a vida sozinho.
- SEM LIMITES: não é sobre excesso ou ostentação; é sobre não aceitar caixas pequenas para o pensamento, a criação e o espírito.
- ESTÉTICA DA SUBTRAÇÃO: precisão, silêncio visual, contraste limpo, frases que ficam ecoando depois que a pessoa vira as costas.`,
  antiPhilosophy: `O QUE A AVA NUNCA DIRIA:
- Frases rasas de coach, autoajuda barata ou "positividade tóxica" (ex.: "acredite nos seus sonhos", "foco força e fé", "seja sua melhor versão", "nunca desista").
- Clichês corporativos, linguagem de palestra ou jargão de marketing.
- Ostentação vazia, arrogância, competição rasa ou modismos passageiros de internet.
- Textos longos demais, explicativos ou óbvios — a frase da AVA confia na inteligência de quem lê.`,
  muralIndexSummary: '',
  muralIndexedAt: null,
  muralImagesCount: 32,
  collectionNotes: `Coleção atual focada 100% em frases (arte tipográfica).
A força da peça está na densidade, originalidade e coerência filosófica da mensagem — pode funcionar como frase única (Frente ou Costas) ou diálogo inteligente entre Frente (síntese curta/peito) e Costas (reflexão/manifesto).`,
  approvedPhrases: [],
  updatedAt: new Date().toISOString(),
};

export async function loadTypographicKnowledgeBase(): Promise<TypographicKnowledgeBase> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { config_key: TYPOGRAPHIC_KB_KEY },
    });
    if (row && row.config_value && typeof row.config_value === 'object') {
      const saved = row.config_value as Partial<TypographicKnowledgeBase>;
      return {
        ...DEFAULT_TYPOGRAPHIC_KB,
        ...saved,
        approvedPhrases: Array.isArray(saved.approvedPhrases) ? saved.approvedPhrases : [],
      };
    }
  } catch (err) {
    console.error('[typographicKnowledge] Falha ao carregar KB:', err);
  }
  return { ...DEFAULT_TYPOGRAPHIC_KB };
}

export async function saveTypographicKnowledgeBase(
  kb: Partial<TypographicKnowledgeBase>
): Promise<TypographicKnowledgeBase> {
  const current = await loadTypographicKnowledgeBase();
  const merged: TypographicKnowledgeBase = {
    ...current,
    ...kb,
    approvedPhrases: Array.isArray(kb.approvedPhrases)
      ? kb.approvedPhrases.slice(0, 60)
      : current.approvedPhrases,
    updatedAt: new Date().toISOString(),
  };

  await prisma.siteSettings.upsert({
    where: { config_key: TYPOGRAPHIC_KB_KEY },
    update: { config_value: merged as unknown as object },
    create: {
      config_key: TYPOGRAPHIC_KB_KEY,
      config_value: merged as unknown as object,
    },
  });

  return merged;
}
