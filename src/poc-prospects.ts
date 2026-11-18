import type { Player } from "./data.ts";
import { pocTargets } from "./poc-targets.ts";
export type PocCandidate = Pick<
  Player,
  "id" | "name" | "club" | "country" | "position" | "source"
>;
export type PocProspect = {
  player: PocCandidate;
  reviewedOn: string;
  competition: string;
  goals?: number;
  userFeeEurMillions?: number;
  ownedByInter?: boolean;
  additionalSources?: { label: string; url: string; publishedOn: string }[];
  performance?: string;
  statsPublishedOn: string | null;
  statsSource: string | null;
  contract: string;
  contractSource: string;
  contractPublishedOn: string;
  financial: string;
  financialSource: string | null;
  financialPublishedOn: string | null;
  historicalFeeBrlMillions: number | null;
  uncertainty: string;
};
export const pocProspects: PocProspect[] = [
  {
    player: {
      id: "crb-mikael",
      name: "Mikael",
      club: "CRB",
      country: "BR",
      position: "CA",
      source:
        "https://www.crb.esp.br/jogos/mikael-lidera-o-ataque-do-crb-em-busca-do-acesso/",
    },
    reviewedOn: "2026-11-17",
    competition: "Série B 2026",
    goals: 17,
    statsPublishedOn: "2026-11-17",
    statsSource:
      "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/17/crb-comeca-a-elaborar-o-planejamento-para-2027.ghtml",
    contract:
      "Vínculo com o CRB para 2027; o clube precisa participar da negociação. A reportagem de 17/11 também aponta queda de rendimento no returno.",
    contractSource:
      "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/17/crb-comeca-a-elaborar-o-planejamento-para-2027.ghtml",
    contractPublishedOn: "2026-11-17",
    financial:
      "Em 28/07/2026, foi noticiada multa de €2 milhões, então equivalente a R$11,6 milhões. É referência histórica de negociação, não preço pedido atual.",
    financialSource:
      "https://ge.globo.com/al/futebol/times/crb/noticia/2026/07/28/artilheiro-do-brasil-mikael-ja-recebeu-proposta-do-sao-paulo-e-da-europa-mas-crb-resiste.ghtml",
    financialPublishedOn: "2026-07-28",
    historicalFeeBrlMillions: 11.6,
    uncertainty:
      "Confirmar valor atual, participação, aceite do clube, salário, luvas e comissões. Gols na Série B não asseguram o mesmo desempenho na Série A.",
  },
  {
    player: {
      id: "sport-perotti",
      name: "Perotti",
      club: "Sport",
      country: "BR",
      position: "CA",
      source: "https://chapecoense.com/2026/03/27/informacao-perotti/",
    },
    reviewedOn: "2026-11-17",
    competition: "Série B 2026",
    goals: 15,
    statsPublishedOn: "2026-11-16",
    statsSource:
      "https://ge.globo.com/pe/futebol/times/sport/noticia/2026/11/16/mesmo-sem-acesso-sport-volta-a-ter-dupla-de-ataque-entre-os-principais-goleadores-da-serie-b.ghtml",
    contract:
      "Emprestado pela Chapecoense ao Sport em 2026. Em 17/11, havia contraproposta de renovação por dois anos; situação de 2027 depende de confirmação.",
    contractSource:
      "https://ge.globo.com/pe/futebol/times/sport/noticia/2026/11/17/sport-avalia-contraproposta-de-perotti-por-renovacao-de-dois-anos.ghtml",
    contractPublishedOn: "2026-11-17",
    financial:
      "Não encontrei taxa de transferência atual publicada nas fontes consultadas. Fim do empréstimo ou do vínculo no Sport não prova liberação sem taxa pela Chapecoense.",
    financialSource: "https://chapecoense.com/2026/03/27/informacao-perotti/",
    financialPublishedOn: "2026-03-27",
    historicalFeeBrlMillions: null,
    uncertainty:
      "Confirmar vínculo com o clube de origem, renovação, eventual taxa, salário e despesas. Não está classificado como livre ou disponível automaticamente.",
  },
  {
    player: {
      id: "crb-crystopher",
      name: "Crystopher",
      club: "CRB",
      country: "BR",
      position: "MEI",
      source:
        "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/12/vice-artilheiro-do-crb-crystopher-preve-duelo-dificil-contra-ceara-jogo-exige-maturidade.ghtml",
    },
    reviewedOn: "2026-11-17",
    competition: "Temporada 2026 · todas as competições",
    performance: "9 gols e 10 assistências até 12/11",
    statsPublishedOn: "2026-11-12",
    statsSource:
      "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/12/vice-artilheiro-do-crb-crystopher-preve-duelo-dificil-contra-ceara-jogo-exige-maturidade.ghtml",
    contract:
      "Em 17/11, o CRB tentava negociar sua permanência para 2027; o futuro não estava definido. Isso não confirma liberação ou aceite de outro clube.",
    contractSource:
      "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/17/crb-comeca-a-elaborar-o-planejamento-para-2027.ghtml",
    contractPublishedOn: "2026-11-17",
    financial:
      "Taxa de contratação e salário não confirmados. Uma possível saída ou fim de vínculo não permite preencher custo zero.",
    financialSource: null,
    financialPublishedOn: null,
    historicalFeeBrlMillions: null,
    uncertainty:
      "Conferir vínculo, eventual renovação, direitos e custo total. Os números publicados são da temporada inteira, não apenas da Série B; faltam minutos, criação por 90 e análise da função para comparar com os meias do Inter.",
  },
  {
    player: {
      id: "cuiaba-joao-basso",
      name: "João Basso",
      club: "Cuiabá",
      country: "BR",
      position: "ZAG",
      source:
        "https://www.cuiabaesporteclube.com.br/noticia/340/cuiaba-acerta-a-contratacao-do-zagueiro-joao-basso/",
    },
    reviewedOn: "2026-11-17",
    competition: "Série B 2026",
    performance: "33 jogos como titular · 85% de acerto de passe",
    statsPublishedOn: "2026-11-16",
    statsSource:
      "https://ge.globo.com/mt/futebol/times/cuiaba/noticia/2026/11/16/com-a-5a-melhor-defesa-da-serie-b-cuiaba-tem-kauan-cristtyan-joao-basso-raul-e-calebe-como-destaques.ghtml",
    contract:
      "O ge de 12/11 informou vínculo no Cuiabá até 30/11/2026. Renovação, direitos e condições para 2027 precisam de confirmação.",
    contractSource:
      "https://ge.globo.com/mt/futebol/times/cuiaba/noticia/2026/11/12/cuiaba-tem-seis-titulares-com-contrato-a-vencer-em-2026-veja-lista.ghtml",
    contractPublishedOn: "2026-11-12",
    financial:
      "Taxa de contratação e salário não confirmados. Contrato próximo do fim não comprova disponibilidade nem contratação sem despesas.",
    financialSource: null,
    financialPublishedOn: null,
    historicalFeeBrlMillions: null,
    uncertainty:
      "Investigar duelos aéreos e no chão, defesa em campo aberto e progressão com bola. Acerto de passe sozinho não mede qualidade defensiva, e os números coletivos do Cuiabá não são uma nota individual.",
  },
  ...pocTargets,
];
