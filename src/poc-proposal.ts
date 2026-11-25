import type { PocConfig, PocInput } from "./poc.ts";
import type { PocAvailability } from "./poc-availability.ts";
import type { PocStudyId } from "./poc-studies.ts";
import { todayInBrazil } from "./valuation.ts";

/**
 * Análise de exemplo para demonstrar os três grupos sem exigir que o usuário
 * preencha 45 notas antes de ver qualquer resultado. As notas são julgamentos
 * editoriais apoiados nas fontes já cadastradas no estudo; custos são
 * hipóteses de desembolso, não preços pedidos. A equipe pode editar tudo.
 */
export const POC_PROPOSAL_ANALYST = "Análise de exemplo · revisar com a equipe";
export const POC_PROPOSAL_EUR_BRL = 6.2;

type Entry = {
  tactical: number;
  quality: number;
  project: number;
  /** null para atletas do próprio elenco (desembolso adicional zero). */
  fee: number | null;
  extras: number | null;
  note: string;
  source: string;
  availability?: Omit<PocAvailability, "checkedOn">;
  feeEur?: number;
};

const hypothesis = (source: string, note: string) => ({
  status: "hypothesis" as const,
  source,
  note,
});

const proposals: Record<PocStudyId, Record<string, Entry>> = {
  attack: {
    "inter-alerrandro": {
      tactical: 7,
      quality: 6.5,
      project: 6.5,
      fee: null,
      extras: null,
      note: "Titular atual. Conhece o modelo de jogo e participa da pressão, mas a produção de gols não garante a vaga para 2027. Serve de base de comparação: só vale trocar se o substituto for claramente melhor.",
      source: "",
    },
    "inter-sanabria": {
      tactical: 6,
      quality: 6,
      project: 5,
      fee: null,
      extras: null,
      note: "Opção do banco, sem custo de contratação. Poucos minutos em 2026 tornam a avaliação incerta (pouca amostra não prova qualidade baixa). Ocupa vaga de estrangeiro.",
      source: "",
    },
    "rivadavia-alex-arce": {
      tactical: 8,
      quality: 8.5,
      project: 7,
      fee: Number((5.6 * POC_PROPOSAL_EUR_BRL).toFixed(8)),
      feeEur: 5.6,
      extras: 3,
      note: "20 gols em 2.525 minutos na temporada 2026 (cerca de 0,71 por 90), referência de área forte no jogo aéreo. É o melhor avaliado do grupo, mas a hipótese de €5,6 mi (câmbio 6,2) mais despesas passa do orçamento inicial e ele ocupa vaga de estrangeiro.",
      source: "https://csir.com.ar/plantel/alex-arce",
      availability: hypothesis(
        "https://csir.com.ar/plantel/alex-arce",
        "Negociável por hipótese do cenário. O plantel oficial o lista no Independiente Rivadavia; não há proposta confirmada.",
      ),
    },
    "corinthians-pedro-raul": {
      tactical: 7.5,
      quality: 6.5,
      project: 6,
      fee: 2,
      extras: 1.5,
      note: "Perfil de pivô que se encaixa na função, mas foi pouco aproveitado no Corinthians em 2026. Empréstimo é possível pela notícia de julho; a taxa de R$2 mi é hipótese, não valor confirmado.",
      source:
        "https://ge.globo.com/futebol/times/corinthians/noticia/2026/07/17/pedro-raul-nao-agrada-outra-vez-e-corinthians-tenta-negocia-lo.ghtml",
      availability: hypothesis(
        "https://ge.globo.com/futebol/times/corinthians/noticia/2026/07/17/pedro-raul-nao-agrada-outra-vez-e-corinthians-tenta-negocia-lo.ghtml",
        "Corinthians tentava negociá-lo em julho de 2026. Negociável por hipótese; condições atuais precisam de confirmação.",
      ),
    },
    "crb-mikael": {
      tactical: 7.5,
      quality: 7.5,
      project: 8,
      fee: 11.6,
      extras: 2,
      note: "Artilheiro da Série B 2026 com 17 gols; ataca a profundidade e finaliza bem na área. A queda no returno e a diferença de nível para a Série A pesam na nota esportiva. A multa noticiada (R$11,6 mi) + despesas cabe no orçamento de R$15 mi.",
      source:
        "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/17/crb-comeca-a-elaborar-o-planejamento-para-2027.ghtml",
      availability: hypothesis(
        "https://ge.globo.com/al/futebol/times/crb/noticia/2026/07/28/artilheiro-do-brasil-mikael-ja-recebeu-proposta-do-sao-paulo-e-da-europa-mas-crb-resiste.ghtml",
        "CRB resistiu a propostas em julho, mas a multa é conhecida. Negociável por hipótese do cenário.",
      ),
    },
  },
  midfield: {
    "inter-thiago-maia": {
      tactical: 7.5,
      quality: 7,
      project: 4,
      fee: null,
      extras: null,
      note: "Contrato anunciado até dezembro de 2026, sem renovação confirmada. Titular de referência: volante de cobertura e passe curto. As notas descrevem o padrão que a reserva precisa se aproximar; ele não concorre à vaga.",
      source:
        "https://internacional.com.br/noticias/masculino/thiago-maia-assina-contrato-definitivo-ate-dezembro-de-2026",
    },
    "inter-bruno-henrique": {
      tactical: 7,
      quality: 6.5,
      project: 4,
      fee: null,
      extras: null,
      note: "Conhece a função e o elenco, sem custo. Aos 37 anos, a capacidade de sustentar sequência de jogos em 2027 é a principal dúvida, por isso a nota de projeto é baixa.",
      source: "",
    },
    "bragantino-eric-ramires": {
      tactical: 7,
      quality: 7,
      project: 8,
      fee: 0,
      extras: 4,
      note: "Segundo volante com chegada à área e experiência de Série A. Vínculo anunciado até dezembro de 2026: hipótese de contratação sem taxa entre clubes, com R$4 mi de luvas e comissões. Precisa confirmar se renovou.",
      source:
        "https://ge.globo.com/sp/vale-do-paraiba-regiao/futebol/times/bragantino/noticia/bragantino-anuncia-contratacao-em-definitivo-do-meia-eric-ramires.ghtml",
      availability: hypothesis(
        "https://ge.globo.com/sp/vale-do-paraiba-regiao/futebol/times/bragantino/noticia/bragantino-anuncia-contratacao-em-definitivo-do-meia-eric-ramires.ghtml",
        "Fim de contrato previsto para dezembro de 2026. Negociável por hipótese; renovação ou pré-contrato não foram verificados.",
      ),
    },
    "crb-crystopher": {
      tactical: 6.5,
      quality: 6.5,
      project: 7.5,
      fee: 3,
      extras: 1,
      note: "9 gols e 10 assistências em 2026, mas como meia de criação; o papel de reserva de volante exige mais proteção defensiva. Números da temporada inteira, não só Série B.",
      source:
        "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/12/vice-artilheiro-do-crb-crystopher-preve-duelo-dificil-contra-ceara-jogo-exige-maturidade.ghtml",
      availability: hypothesis(
        "https://ge.globo.com/al/futebol/times/crb/noticia/2026/11/17/crb-comeca-a-elaborar-o-planejamento-para-2027.ghtml",
        "Futuro indefinido no CRB em 17/11. Negociável por hipótese do cenário.",
      ),
    },
    "cerro-agustin-almendra": {
      tactical: 7.5,
      quality: 7.5,
      project: 7,
      fee: 18,
      extras: 2,
      note: "Bom passe e controle do ritmo; tecnicamente o mais completo. Chegou ao Cerro Porteño em julho com três temporadas de vínculo, então a hipótese de taxa é alta e ele ocupa vaga de estrangeiro.",
      source:
        "https://www.vssports.com.py/versus/2026/07/17/cerro-porteno-anuncia-oficialmente-a-agustin-almendra",
      availability: hypothesis(
        "https://www.vssports.com.py/versus/2026/07/17/cerro-porteno-anuncia-oficialmente-a-agustin-almendra",
        "Contratado recentemente pelo Cerro Porteño. Negociável apenas por hipótese do cenário.",
      ),
    },
  },
  defense: {
    "inter-maripan": {
      tactical: 8,
      quality: 7.5,
      project: 7,
      fee: null,
      extras: null,
      note: "Já pertence ao Inter (contrato até 2028), forte no jogo aéreo e com experiência de seleção chilena. Ocupa a vaga de estrangeiro que Mercado libera ao se aposentar.",
      source:
        "https://loja.internacional.com.br/noticias/masculino/guillermo-maripan-e-o-novo-reforco-do-internacional",
    },
    "cuiaba-joao-basso": {
      tactical: 7,
      quality: 7,
      project: 7.5,
      fee: 0,
      extras: 2.5,
      note: "33 jogos como titular na Série B, com 85% de acerto de passe, em uma das melhores defesas da competição. Vínculo até 30/11/2026: hipótese sem taxa, com R$2,5 mi de despesas.",
      source:
        "https://ge.globo.com/mt/futebol/times/cuiaba/noticia/2026/11/16/com-a-5a-melhor-defesa-da-serie-b-cuiaba-tem-kauan-cristtyan-joao-basso-raul-e-calebe-como-destaques.ghtml",
      availability: hypothesis(
        "https://ge.globo.com/mt/futebol/times/cuiaba/noticia/2026/11/12/cuiaba-tem-seis-titulares-com-contrato-a-vencer-em-2026-veja-lista.ghtml",
        "Contrato a vencer em 30/11/2026. Negociável por hipótese; renovação não verificada.",
      ),
    },
    "juventude-messias": {
      tactical: 7,
      quality: 6.5,
      project: 6,
      fee: 8,
      extras: 1.5,
      note: "Zagueiro experiente na Série A, bom posicionamento. Contrato até 2027 exige taxa (hipótese de R$8 mi) e a idade limita o horizonte de projeto.",
      source:
        "https://www.juventude.com.br/blog/messias-e-do-ju-zagueiro-e-a-nova-contratacao-para-2026",
      availability: hypothesis(
        "https://www.juventude.com.br/blog/messias-e-do-ju-zagueiro-e-a-nova-contratacao-para-2026",
        "Contrato vigente até 2027. Negociável por hipótese do cenário.",
      ),
    },
    "atletico-lyanco": {
      tactical: 7.5,
      quality: 7.5,
      project: 7,
      fee: 25,
      extras: 3,
      note: "Bom nível na Série A e boa saída de bola. Renovou até 2029, por isso a hipótese de taxa (R$25 mi) passa do orçamento inicial.",
      source: "https://atletico.com.br/lyanco-renova-contrato-com-o-atletico/",
      availability: hypothesis(
        "https://atletico.com.br/lyanco-renova-contrato-com-o-atletico/",
        "Contrato longo com o Atlético-MG. Negociável apenas por hipótese do cenário.",
      ),
    },
    "cruzeiro-joao-marcelo": {
      tactical: 7,
      quality: 7,
      project: 5,
      fee: 15,
      extras: 2,
      note: "Bom zagueiro jovem, mas a lesão no joelho noticiada em novembro de 2026, com retorno só em 2027, impede contar com ele para suceder Mercado agora.",
      source:
        "https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/11/04/escalacao-do-cruzeiro-artur-jorge-tera-quatro-mudancas-para-duelo-direto-com-bahia-veja-provavel-time.ghtml",
      availability: {
        status: "unavailable",
        source:
          "https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/11/04/escalacao-do-cruzeiro-artur-jorge-tera-quatro-mudancas-para-duelo-direto-com-bahia-veja-provavel-time.ghtml",
        note: "Lesão no joelho com retorno previsto para 2027. Fora deste estudo até atualização médica.",
      },
    },
  },
};

export const hasPocProposal = (c: Pick<PocConfig, "studyId">) =>
  !!c.studyId && c.studyId in proposals;

/** Quantos jogadores do grupo já têm alguma nota, custo ou argumento. */
export function pocFilledCount(c: PocConfig) {
  return c.selected.filter((id) => {
    const i = c.inputs[id];
    return (
      i.tactical !== null ||
      i.quality !== null ||
      i.project !== null ||
      i.fee !== null ||
      i.extras !== null ||
      i.note.trim() !== ""
    );
  }).length;
}

export function applyPocProposal(
  c: PocConfig,
  on = todayInBrazil(),
): PocConfig {
  const entries = c.studyId ? proposals[c.studyId] : undefined;
  if (!entries) throw Error("Este grupo não tem análise de exemplo.");
  const inputs = { ...c.inputs };
  for (const [id, e] of Object.entries(entries)) {
    const previous = inputs[id];
    const next: PocInput = {
      ...(previous?.observation ? { observation: previous.observation } : {}),
      ...(e.feeEur !== undefined
        ? {
            feeBasis: {
              amountEurMillions: e.feeEur,
              eurBrl: POC_PROPOSAL_EUR_BRL,
              kind: "user-hypothesis" as const,
            },
          }
        : {}),
      availability: e.availability
        ? { ...e.availability, checkedOn: on }
        : previous?.availability,
      tactical: e.tactical,
      quality: e.quality,
      project: e.project,
      fee: e.fee,
      extras: e.extras,
      note: e.note,
      source: e.source,
    };
    inputs[id] = next;
  }
  return {
    ...c,
    analyst: c.analyst.trim() || POC_PROPOSAL_ANALYST,
    eurBrl: c.eurBrl ?? POC_PROPOSAL_EUR_BRL,
    inputs,
  };
}
