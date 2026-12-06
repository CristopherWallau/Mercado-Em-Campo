import type { Player, Position } from "./data.ts";

/**
 * Nota de recomendação MC: definida pela nossa equipe e mostrada ao usuário.
 * O usuário não avalia jogadores; ele troca com base nesta nota.
 *
 * Para os três casos do Internacional (Alerrandro, Thiago Maia e Mercado) a
 * nota vem da análise da equipe (encaixe 40, avaliação esportiva 30, projeto
 * 10). Os demais atletas reais usam a nota já cadastrada no catálogo.
 */
export const mcReasons: Record<string, string> = {
  "gremio-carlos-vinicius":
    "Contrato com o Vasco e multa rescisória de R$ 50 mi: contratação praticamente inviável no orçamento atual.",
  "inter-alerrandro":
    "Conhece o modelo de jogo e participa da pressão, mas a produção de gols não garante a vaga para 2027.",
  "inter-sanabria":
    "Opção do banco, com poucos minutos em 2026. Ocupa vaga de estrangeiro.",
  "rivadavia-alex-arce":
    "20 gols em 2.525 minutos em 2026, forte referência de área. Custo alto e ocupa vaga de estrangeiro.",
  "corinthians-pedro-raul":
    "Pivô que se encaixa na função, mas foi pouco aproveitado no Corinthians em 2026. Chegaria por empréstimo.",
  "crb-mikael":
    "Artilheiro da Série B 2026 com 17 gols; ataca a profundidade e finaliza bem. Cabe no orçamento.",
  "inter-thiago-maia":
    "Volante de cobertura e passe curto, mas o contrato anunciado vai só até dezembro de 2026 e a renovação não está confirmada; contar com ele em 2027 é arriscado.",
  "inter-bruno-henrique":
    "Conhece a função e o elenco, mas aos 37 anos a sequência de jogos em 2027 é a principal dúvida.",
  "bragantino-eric-ramires":
    "Volante com chegada à área e experiência de Série A, pronto para assumir a posição em 2027. Fim de contrato: só luvas e comissões.",
  "crb-crystopher":
    "9 gols e 10 assistências em 2026, mais meia de criação do que volante.",
  "cerro-agustin-almendra":
    "Bom passe e controle do ritmo. Chegou ao Cerro em julho; custo alto e ocupa vaga de estrangeiro.",
  "inter-gabriel-mercado":
    "Referência da zaga, mas a aposentadoria prevista aos 39 anos abre a sucessão.",
  "inter-maripan":
    "Já é do Inter, forte no jogo aéreo e com experiência de seleção. Ocupa a vaga de estrangeiro que Mercado libera.",
  "cuiaba-joao-basso":
    "33 jogos como titular na Série B, em uma das melhores defesas. Contrato termina em novembro.",
  "juventude-messias":
    "Experiente na Série A e bem posicionado; contrato até 2027 exige taxa.",
  "atletico-lyanco":
    "Bom nível na Série A e boa saída de bola. Renovou até 2029, por isso o custo é alto.",
};

export const mcScores: Record<string, number> = {
  "inter-alerrandro": 6.75,
  "inter-sanabria": 5.88,
  "rivadavia-alex-arce": 8.06,
  "corinthians-pedro-raul": 6.94,
  "crb-mikael": 7.56,
  "inter-thiago-maia": 6.88,
  "inter-bruno-henrique": 6.44,
  "bragantino-eric-ramires": 7.13,
  "crb-crystopher": 6.63,
  "cerro-agustin-almendra": 7.44,
  "inter-gabriel-mercado": 6.5,
  "inter-maripan": 7.69,
  "cuiaba-joao-basso": 7.06,
  "juventude-messias": 6.69,
  "atletico-lyanco": 7.44,
};

/** Fotos oficiais baixadas para public/players. */
const photos: Record<string, string> = {
  "inter-thiago-maia": "/players/inter-thiago-maia.jpg",
};
const extra = (
  id: string,
  name: string,
  club: string,
  clubId: string | undefined,
  country: string,
  nationality: string,
  position: Position,
  fee: number,
  source: string,
): Player => ({
  id,
  name,
  initials: name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join(""),
  age: null,
  country,
  nationality,
  club,
  ...(clubId ? { clubId } : {}),
  position,
  number: 0,
  score: mcScores[id],
  estimatedFee: fee,
  baseValue: fee,
  attributes: [],
  source,
  checkedAt: "2026-11-17",
  photo: photos[id] ?? null,
  real: true,
});

/** Atletas dos três casos que não estavam no catálogo oficial do app. */
export const mcPlayers: Player[] = [
  extra(
    "inter-thiago-maia",
    "Thiago Maia",
    "Internacional",
    "inter",
    "BR",
    "Brasileiro",
    "VOL",
    0,
    "https://internacional.com.br/noticias/masculino/thiago-maia-assina-contrato-definitivo-ate-dezembro-de-2026",
  ),
  extra(
    "inter-maripan",
    "Maripán",
    "Internacional",
    "inter",
    "CL",
    "Chileno",
    "ZAG",
    0,
    "https://loja.internacional.com.br/noticias/masculino/guillermo-maripan-e-o-novo-reforco-do-internacional",
  ),
  extra(
    "crb-mikael",
    "Mikael",
    "CRB",
    undefined,
    "BR",
    "Brasileiro",
    "CA",
    13.6,
    "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/17/crb-comeca-a-elaborar-o-planejamento-para-2027.ghtml",
  ),
  extra(
    "corinthians-pedro-raul",
    "Pedro Raul",
    "Corinthians",
    undefined,
    "BR",
    "Brasileiro",
    "CA",
    3.5,
    "https://ge.globo.com/futebol/times/corinthians/noticia/2026/07/17/pedro-raul-nao-agrada-outra-vez-e-corinthians-tenta-negocia-lo.ghtml",
  ),
  extra(
    "rivadavia-alex-arce",
    "Alex Arce",
    "Independiente Rivadavia",
    undefined,
    "PY",
    "Paraguaio",
    "CA",
    37.72,
    "https://csir.com.ar/plantel/alex-arce",
  ),
  extra(
    "bragantino-eric-ramires",
    "Eric Ramires",
    "Red Bull Bragantino",
    undefined,
    "BR",
    "Brasileiro",
    "MEI",
    4,
    "https://ge.globo.com/sp/vale-do-paraiba-regiao/futebol/times/bragantino/noticia/bragantino-anuncia-contratacao-em-definitivo-do-meia-eric-ramires.ghtml",
  ),
  extra(
    "crb-crystopher",
    "Crystopher",
    "CRB",
    undefined,
    "BR",
    "Brasileiro",
    "MEI",
    4,
    "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/12/vice-artilheiro-do-crb-crystopher-preve-duelo-dificil-contra-ceara-jogo-exige-maturidade.ghtml",
  ),
  extra(
    "cerro-agustin-almendra",
    "Agustín Almendra",
    "Cerro Porteño",
    undefined,
    "AR",
    "Argentino",
    "MEI",
    20,
    "https://www.vssports.com.py/versus/2026/07/17/cerro-porteno-anuncia-oficialmente-a-agustin-almendra",
  ),
  extra(
    "cuiaba-joao-basso",
    "João Basso",
    "Cuiabá",
    undefined,
    "BR",
    "Brasileiro",
    "ZAG",
    2.5,
    "https://ge.globo.com/mt/futebol/times/cuiaba/noticia/2026/11/16/com-a-5a-melhor-defesa-da-serie-b-cuiaba-tem-kauan-cristtyan-joao-basso-raul-e-calebe-como-destaques.ghtml",
  ),
  extra(
    "juventude-messias",
    "Messias",
    "Juventude",
    undefined,
    "BR",
    "Brasileiro",
    "ZAG",
    9.5,
    "https://www.juventude.com.br/blog/messias-e-do-ju-zagueiro-e-a-nova-contratacao-para-2026",
  ),
  extra(
    "atletico-lyanco",
    "Lyanco",
    "Atlético-MG",
    undefined,
    "BR",
    "Brasileiro",
    "ZAG",
    28,
    "https://atletico.com.br/lyanco-renova-contrato-com-o-atletico/",
  ),
];

/** Nota MC de um atleta real: análise da equipe ou nota do catálogo. */
export const mcScore = (p: Pick<Player, "id" | "score">) =>
  mcScores[p.id] ?? p.score;

/**
 * Grupos analisados pela equipe, indexados pelo titular. Ao trocar um desses
 * titulares, o pódio compara apenas os nomes do grupo.
 */
export const mcGroups: Record<string, string[]> = {
  "inter-alerrandro": [
    "inter-alerrandro",
    "inter-sanabria",
    "rivadavia-alex-arce",
    "corinthians-pedro-raul",
    "crb-mikael",
  ],
  "inter-thiago-maia": [
    "inter-thiago-maia",
    "inter-bruno-henrique",
    "bragantino-eric-ramires",
    "crb-crystopher",
    "cerro-agustin-almendra",
  ],
  "inter-gabriel-mercado": [
    "inter-gabriel-mercado",
    "inter-maripan",
    "cuiaba-joao-basso",
    "juventude-messias",
    "atletico-lyanco",
  ],
};

/** Pesos da nota MC nos casos analisados: encaixe 40, nível esportivo 30, projeto 10. */
export const mcWeights = { tactical: 40, quality: 30, project: 10 } as const;
export const mcPartLabels = {
  tactical: "Encaixe na função",
  quality: "Nível esportivo",
  project: "Adequação ao projeto",
} as const;
export type McParts = Record<keyof typeof mcWeights, number>;
/** Componentes de cada nota analisada; a nota é a média ponderada deles. */
export const mcParts: Record<string, McParts> = {
  "inter-alerrandro": { tactical: 7, quality: 6.5, project: 6.5 },
  "inter-sanabria": { tactical: 6, quality: 6, project: 5 },
  "rivadavia-alex-arce": { tactical: 8, quality: 8.5, project: 7 },
  "corinthians-pedro-raul": { tactical: 7.5, quality: 6.5, project: 6 },
  "crb-mikael": { tactical: 7.5, quality: 7.5, project: 8 },
  "inter-thiago-maia": { tactical: 7.5, quality: 7, project: 4 },
  "inter-bruno-henrique": { tactical: 7, quality: 6.5, project: 4 },
  "bragantino-eric-ramires": { tactical: 7, quality: 7, project: 8 },
  "crb-crystopher": { tactical: 6.5, quality: 6.5, project: 7.5 },
  "cerro-agustin-almendra": { tactical: 7.5, quality: 7.5, project: 7 },
  "inter-gabriel-mercado": { tactical: 7, quality: 7, project: 3 },
  "inter-maripan": { tactical: 8, quality: 7.5, project: 7 },
  "cuiaba-joao-basso": { tactical: 7, quality: 7, project: 7.5 },
  "juventude-messias": { tactical: 7, quality: 6.5, project: 6 },
  "atletico-lyanco": { tactical: 7.5, quality: 7.5, project: 7 },
};
export const mcWeighted = (p: McParts) => {
  const total = mcWeights.tactical + mcWeights.quality + mcWeights.project;
  return (
    (p.tactical * mcWeights.tactical +
      p.quality * mcWeights.quality +
      p.project * mcWeights.project) /
    total
  );
};
