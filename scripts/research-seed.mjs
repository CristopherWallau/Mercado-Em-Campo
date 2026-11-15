// Curadoria manual. Null significa que o dado não foi confirmado na consulta.
// Fontes são preservadas por negociação; não é uma coleta completa da janela.
const checkedAt = "2026-11-15";
const source = (publisher, url, publishedOn, note, type = "press") => ({
  publisher,
  url,
  publishedOn,
  note,
  type,
  checkedAt,
});
const overview = source(
  "Lance!",
  "https://www.lance.com.br/futebol-nacional/janela-do-brasileirao-encerrada-veja-quem-mais-gastou-e-todas-as-negociacoes.html",
  "2026-09-12",
  "Balanço da segunda janela; valores de imprensa sem decomposição contratual.",
);
const vasco = source(
  "ge",
  "https://ge.globo.com/futebol/times/vasco/noticia/2026/09/12/pagamentos-futuros-e-atletas-emprestados-vasco-reforca-elenco-na-janela-mesmo-sem-venda-da-saf.ghtml",
  "2026-09-12",
  "Balanço das contratações e modalidades de negócio.",
);
const fla = source(
  "ge",
  "https://ge.globo.com/futebol/times/flamengo/noticia/2026/09/12/balanco-da-janela-do-flamengo-tem-interesse-em-astros-dupla-de-reforcos-e-polemica-com-plata.ghtml",
  "2026-09-12",
  "Balanço da janela do Flamengo.",
);
const flaPresentation = source(
  "ge",
  "https://ge.globo.com/futebol/times/flamengo/noticia/2026/09/04/freitas-celebra-chegada-ao-flamengo-e-promete-intensidade-nao-tem-uma-bola-perdida.ghtml",
  "2026-09-04",
  "Freitas: US$ 7 mi fixos e US$ 2 mi condicionais segundo o Flamengo; River informa US$ 15 mi. Compra de 80%.",
);
const flaAccounting = source(
  "Flamengo",
  "https://storage.googleapis.com/crf-strapi-media-prd/Relatorio_de_Transparencia_e_Demonstracoes_Financeiras_3_Tri_2026_d4fa815359/Relatorio_de_Transparencia_e_Demonstracoes_Financeiras_3_Tri_2026_d4fa815359.pdf#page=42",
  null,
  "Nota 7: totais capitalizados de R$ 66,787 mi (Freitas) e R$ 43,947 mi (Valencia). Incluem despesas além da taxa de transferência. Publicação não datada no PDF.",
  "official",
);
const regularized = source(
  "O Dia",
  "https://odia.ig.com.br/esporte/flamengo/2026/09/amp/7297895-valencia-e-joaquin-freitas-sao-regularizados-no-bid.html",
  "2026-09-02",
  "BID de 02/09; Valencia por € 5 mi, Freitas por US$ 7 mi fixos mais US$ 2 mi condicionais.",
);
const cruzeiro = source(
  "ge",
  "https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/07/20/contratacoes-do-cruzeiro-para-2026-veja-quem-chega-quem-fica-e-quem-vai-embora.ghtml",
  "2026-07-20",
  "Página de acompanhamento atualizada durante a janela; valores apresentados como noticiados.",
);
const deal = (id, playerName, buyer, position, fee, evidence, extra = {}) => ({
  id,
  playerName,
  catalogPlayerId: null,
  position,
  age: null,
  announcedOn: null,
  windowId: "br-a-2026-2",
  windowConfirmed: true,
  buyer,
  seller: null,
  destination: "BR-A",
  kind: "permanent",
  rightsPct: null,
  fee: {
    amount: null,
    currency: "BRL",
    basis: "undisclosed",
    brlMillions: null,
    bonuses: null,
    ...fee,
  },
  review: "pending",
  evidence,
  notes:
    "Percentual, contrato anterior e desempenho pré-negociação ainda não verificados.",
  ...extra,
});
const rows = [
  ["kerwin-vargas", "Kerwin Vargas", "Athletico-PR", null, 5.2],
  ["jorge-rivaldo", "Jorge Rivaldo", "Athletico-PR", null, 1.2],
  ["ruan", "Ruan", "Atlético-MG", null, 3.5],
  ["fred", "Fred", "Atlético-MG", "VOL", 2],
  ["marco-moreno", "Marco Moreno", "Bahia", "ZAG", 1.5],
  ["guido-herrera", "Guido Herrera", "Bahia", "GOL", 0.438],
  ["nahuel-ferraresi", "Nahuel Ferraresi", "Botafogo", "ZAG", 3.5],
  ["domingos-andrade", "Domingos Andrade", "Botafogo", "VOL", 1.5],
  ["warleson", "Warleson", "Botafogo", "GOL", 0.75],
  ["lucas-monzon", "Lucas Monzón", "Botafogo", "ZAG", 0.7],
  ["gustavo-marques", "Gustavo Marques", "RB Bragantino", "ZAG", 3.5],
  ["antonio-galeano", "Antonio Galeano", "Remo", null, 0.5],
].map(([id, name, buyer, position, amount]) =>
  deal(
    id,
    name,
    buyer,
    position,
    { amount, currency: "EUR", basis: "headline" },
    [overview],
  ),
);
export const dataset = {
  version: 1,
  checkedAt,
  calendarVerifiedThrough: "2026-12-31",
  windows: [
    {
      id: "br-a-2026-1",
      label: "Brasil · Série A · 1ª janela de 2026",
      startsOn: "2026-01-05",
      internationalStartsOn: "2026-01-05",
      endsOn: "2026-03-03",
      sourceUrl: "https://www.cbf.com.br/a-cbf/drt/janela-de-transferencia",
    },
    {
      id: "br-a-2026-2",
      label: "Brasil · Série A · 2ª janela de 2026",
      startsOn: "2026-07-09",
      internationalStartsOn: "2026-07-20",
      endsOn: "2026-09-11",
      sourceUrl: "https://www.cbf.com.br/a-cbf/drt/janela-de-transferencia",
    },
  ],
  deals: [
    ...rows,
    deal(
      "vasco-colidio",
      "Facundo Colidio",
      "Vasco",
      "CA",
      { amount: 23, currency: "BRL", basis: "headline", brlMillions: 23 },
      [vasco],
      {
        seller: "River Plate",
        notes:
          "Valor noticiado em reais. Participação adquirida e parcela fixa ainda precisam de fonte consolidada.",
      },
    ),
    deal(
      "vasco-bruno-duarte",
      "Bruno Duarte",
      "Vasco",
      "CA",
      { amount: 12, currency: "BRL", basis: "headline", brlMillions: 12 },
      [
        vasco,
        source(
          "NetLusa",
          "https://netlusa.com.br/noticias-da-portuguesa/venda-de-atacante-ao-vasco-deve-render-cerca-de-r-100-mil-para-a-lusa",
          null,
          "Matéria cita € 2 mi; balanço do ge cita US$ 2 mi. Não escolher uma moeda sem conciliação.",
        ),
      ],
      {
        age: 30,
        seller: "Estrela Vermelha",
        review: "conflict",
        notes:
          "Divergência na moeda de origem. O valor aproximado em reais não resolve a diferença contratual.",
      },
    ),
    deal(
      "santiago-sosa",
      "Santiago Sosa",
      "Vasco",
      "VOL",
      { amount: 36, currency: "BRL", basis: "headline", brlMillions: 36 },
      [vasco],
      { seller: "Racing" },
    ),
    deal(
      "alan-lescano",
      "Alan Lescano",
      "Vasco",
      "MEI",
      { amount: 36, currency: "BRL", basis: "headline", brlMillions: 36 },
      [vasco],
    ),
    deal(
      "gabriel-pereira",
      "Gabriel Pereira",
      "Vasco",
      "ZAG",
      { amount: 1.5, currency: "EUR", basis: "headline", brlMillions: 9 },
      [vasco],
      {
        seller: "Copenhagen",
        kind: "loan",
        notes:
          "Taxa de empréstimo; opção ou obrigação de compra não equivale a compra concluída.",
      },
    ),
    deal(
      "paulinho",
      "Paulinho",
      "Vasco",
      "LE",
      { amount: 0, basis: "fixed", brlMillions: 0 },
      [vasco],
      {
        kind: "free",
        notes:
          "Pré-contrato. Sem taxa não significa ausência de luvas, salário ou comissões.",
      },
    ),
    deal(
      "flamengo-joaquin-freitas",
      "Joaquín Freitas",
      "Flamengo",
      "CA",
      {
        amount: 7,
        currency: "USD",
        basis: "fixed",
        brlMillions: 36.31,
        bonuses: 2,
      },
      [flaPresentation, regularized, flaAccounting],
      {
        catalogPlayerId: "flamengo-joaquin-freitas",
        age: 19,
        announcedOn: null,
        seller: "River Plate",
        rightsPct: 80,
        review: "conflict",
        notes:
          "Há versões divergentes. O custo contábil oficial inclui luvas, impostos e intermediação; não substitui a taxa fixa isolada.",
      },
    ),
    deal(
      "flamengo-anthony-valencia",
      "Anthony Valencia",
      "Flamengo",
      "PD",
      { amount: 5, currency: "EUR", basis: "headline", brlMillions: 30 },
      [regularized, flaAccounting],
      {
        catalogPlayerId: "flamengo-anthony-valencia",
        age: 23,
        announcedOn: null,
        seller: "Royal Antwerp",
        notes:
          "Notícia apresenta cerca de R$ 30 mi; custo contábil total é outra medida. Percentual e bônus precisam de conciliação.",
      },
    ),
    deal(
      "everton-cebolinha",
      "Everton Cebolinha",
      "Santos",
      "PE",
      { amount: 0, basis: "fixed", brlMillions: 0 },
      [fla],
      {
        seller: "Flamengo",
        kind: "free",
        notes:
          "Rescisão e contratação sem taxa; não usar zero como preço de centroavante contratado.",
      },
    ),
    deal(
      "plata-nao-concluido",
      "Gonzalo Plata",
      "Dínamo Moscou",
      "PD",
      { amount: 10, currency: "EUR", basis: "headline" },
      [fla],
      {
        catalogPlayerId: "flamengo-g-plata",
        seller: "Flamengo",
        destination: "abroad",
        kind: "unknown",
        review: "conflict",
        notes:
          "Negociação desfeita após exames. Não é venda concluída nem comparável.",
      },
    ),
    deal(
      "nicolas-azambuja",
      "Nicolás Azambuja",
      "Athletico-PR",
      "CA",
      { amount: 1, currency: "USD", basis: "fixed", brlMillions: 5 },
      [
        source(
          "Esporte News Mundo / Terra",
          "https://www.terra.com.br/amp/esportes/futebol/internacional/athletico-fecha-contratacao-de-promessa-com-passagem-pela-selecao-uruguaia%2Cd638f6371006baaf478803b4ece2861dk8fewv4e.html",
          "2026-08-19",
          "Reportagem informa US$ 1 mi por 70%, com possibilidade de mais 20% mediante metas.",
        ),
      ],
      {
        age: 18,
        announcedOn: "2026-08-19",
        seller: "Danubio",
        destination: "BR-U20",
        rightsPct: 70,
        review: "reviewed",
        notes:
          "Reforço inicialmente para o sub-20. Compra parcial; não extrapolar linearmente para 100% dos direitos.",
      },
    ),
    deal(
      "inter-sanabria",
      "Sanabria",
      "Internacional",
      "CA",
      {},
      [
        source(
          "Sport Club Internacional",
          "https://sitiooficial.internacional.com.br/noticias/masculino/sanabria-e-o-novo-atacante-do-inter",
          "2026-08-20",
          "Anúncio confirma transferência definitiva e contrato até dezembro de 2029; não publica taxa.",
          "official",
        ),
      ],
      {
        catalogPlayerId: "inter-sanabria",
        age: 30,
        announcedOn: "2026-08-20",
        seller: "Cremonese",
        review: "reviewed",
        notes:
          "Valor não divulgado. Nunca converter ausência de informação em custo zero.",
      },
    ),
    deal(
      "palmeiras-bruno-bertinato",
      "Bruno Bertinato",
      "Palmeiras",
      "GOL",
      { amount: 0, basis: "fixed", brlMillions: 0 },
      [
        source(
          "ge",
          "https://ge.globo.com/futebol/times/palmeiras/noticia/2026/08/25/palmeiras-anuncia-a-contratacao-do-goleiro-bruno-bertinato.ghtml",
          "2026-08-25",
          "Rescisão com a Portuguesa e vínculo até o fim de 2026.",
        ),
      ],
      {
        catalogPlayerId: "palmeiras-bruno-bertinato",
        announcedOn: "2026-08-25",
        seller: "Portuguesa",
        kind: "free",
      },
    ),
    deal(
      "gabriel-pec",
      "Gabriel Pec",
      "Cruzeiro",
      null,
      { amount: 60, basis: "headline", brlMillions: 60 },
      [
        source(
          "ge",
          "https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/08/22/cruzeiro-vai-contratar-mais-veja-o-que-sera-feito-ate-o-fim-da-janela.ghtml",
          "2026-08-22",
          "Reportagem cita negociação de R$ 60 mi. Não detalha percentual e parcela fixa.",
        ),
      ],
      { seller: "LA Galaxy" },
    ),
    deal(
      "ze-lucas",
      "Zé Lucas",
      "Cruzeiro",
      "VOL",
      { amount: 25, basis: "headline", brlMillions: 25 },
      [cruzeiro],
      { seller: "Sport" },
    ),
    deal(
      "gabriel-rojas",
      "Gabriel Rojas",
      "Cruzeiro",
      "LE",
      { amount: 25, currency: "BRL", basis: "headline", brlMillions: 25 },
      [
        source(
          "O Tempo",
          "https://www.otempo.com.br/sports/cruzeiro/2026/9/15/cruzeiro-fecha-janela-com-sete-reforcos-12-saidas-e-lucro-de-mais-de-r-87-milhoes",
          "2026-09-15",
          "Balanço da segunda janela; composição do preço permanece em conferência.",
        ),
      ],
      {
        notes:
          "Valor do balanço geral precisa de confirmação na matéria individual; não participa da estimativa.",
      },
    ),
    deal(
      "rene-historico",
      "Renê",
      "Vitória",
      "CA",
      { amount: 1, currency: "EUR", basis: "fixed", brlMillions: 5.8 },
      [
        source(
          "ge",
          "https://ge.globo.com/ba/futebol/times/vitoria/noticia/2026/06/05/vitoria-anuncia-a-compra-do-atacante-rene.ghtml",
          "2026-06-05",
          "Compra anunciada em junho; atualização em julho informa ajuste da participação para 50%.",
        ),
      ],
      {
        age: 22,
        announcedOn: "2026-06-05",
        windowId: null,
        windowConfirmed: false,
        seller: "Portuguesa",
        rightsPct: 50,
        review: "reviewed",
        notes:
          "Anúncio anterior ao recorte. Registro de auditoria, sem confirmação de registro na segunda janela.",
      },
    ),
    deal(
      "chris-ramos-historico",
      "Chris Ramos",
      "Botafogo",
      "CA",
      { amount: null, currency: "EUR", basis: "undisclosed" },
      [
        source(
          "O Dia",
          "https://odia.ig.com.br/esporte/botafogo/2026/07/7273268-botafogo-finaliza-compra-de-chris-ramos-que-acerta-novo-contrato.html",
          "2026-07-04",
          "Compra concluída antes da abertura; reportagem diz que os valores não foram divulgados.",
        ),
      ],
      {
        announcedOn: "2026-07-04",
        windowId: null,
        windowConfirmed: false,
        seller: "Cádiz",
        review: "reviewed",
        notes:
          "Estimativa anterior de € 3,5 mi não é preço confirmado. Mantido fora do recorte sem inferir data de registro.",
      },
    ),
  ],
};
