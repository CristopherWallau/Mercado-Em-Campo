import type { PocProspect } from "./poc-prospects.ts";

const pending = (
  player: PocProspect["player"],
  contract: string,
  contractSource: string,
  contractPublishedOn: string,
  uncertainty: string,
): PocProspect => ({
  player,
  reviewedOn: "2026-11-17",
  competition: "Desempenho a documentar no mesmo período",
  performance: "Estatísticas comparáveis ainda não preenchidas",
  statsPublishedOn: null,
  statsSource: null,
  contract,
  contractSource,
  contractPublishedOn,
  financial:
    "Taxa, luvas, comissões e salário não confirmados para uma nova operação. Não se usa valor de mercado como preço pedido.",
  financialSource: null,
  financialPublishedOn: null,
  historicalFeeBrlMillions: null,
  uncertainty,
});

export const pocTargets: PocProspect[] = [
  {
    ...pending(
      {
        id: "rivadavia-alex-arce",
        name: "Alex Arce",
        club: "Independiente Rivadavia",
        country: "PY",
        position: "CA",
        source: "https://csir.com.ar/plantel/alex-arce",
      },
      "O plantel oficial o registra no Independiente Rivadavia. Confirmar prazo, direitos e aceite do clube para 2027.",
      "https://csir.com.ar/plantel/alex-arce",
      "2026-11-17",
      "A equipe indicou aproximadamente €5,6 milhões como hipótese de taxa. Essa indicação não é uma proposta confirmada; câmbio e despesas precisam ser explicitados. Ocupa vaga de estrangeiro.",
    ),
    competition: "Temporada 2026 · página oficial consultada em 17/11",
    performance: "20 gols · 35 jogos · 2.525 minutos",
    statsSource: "https://csir.com.ar/plantel/alex-arce",
    financial:
      "Hipótese fornecida pela equipe: €5,6 milhões. Não é cotação, preço pedido verificado ou taxa de transferência concluída. Deve ser convertida com câmbio explícito antes de comparar ao orçamento em reais.",
    userFeeEurMillions: 5.6,
  },
  pending(
    {
      id: "corinthians-pedro-raul",
      name: "Pedro Raul",
      club: "Corinthians",
      country: "BR",
      position: "CA",
      source:
        "https://ge.globo.com/futebol/times/corinthians/noticia/2026/07/17/pedro-raul-nao-agrada-outra-vez-e-corinthians-tenta-negocia-lo.ghtml",
    },
    "Vínculo noticiado até dezembro de 2028. Em julho, o Corinthians considerava empréstimo com pagamento integral do salário pelo destino.",
    "https://ge.globo.com/futebol/times/corinthians/noticia/2026/07/17/pedro-raul-nao-agrada-outra-vez-e-corinthians-tenta-negocia-lo.ghtml",
    "2026-07-17",
    "Empréstimo é uma modalidade a negociar, não uma taxa zero presumida. Verificar salário, eventual taxa, prazo e condição de compra. O custo da compra antiga pelo Corinthians não é o preço atual.",
  ),
  pending(
    {
      id: "bragantino-eric-ramires",
      name: "Eric Ramires",
      club: "Red Bull Bragantino",
      country: "BR",
      position: "MEI",
      source:
        "https://ge.globo.com/sp/vale-do-paraiba-regiao/futebol/times/bragantino/noticia/bragantino-anuncia-contratacao-em-definitivo-do-meia-eric-ramires.ghtml",
    },
    "A contratação em definitivo anunciou vínculo até dezembro de 2026. É necessário confirmar se houve renovação ou pré-contrato posterior.",
    "https://ge.globo.com/sp/vale-do-paraiba-regiao/futebol/times/bragantino/noticia/bragantino-anuncia-contratacao-em-definitivo-do-meia-eric-ramires.ghtml",
    "2021-12-20",
    "Fim de contrato pode permitir negociação sem taxa entre clubes, mas não confirma ausência de luvas, comissões ou salário. Avaliar proteção defensiva e função de segundo volante, não apenas produção ofensiva.",
  ),
  pending(
    {
      id: "cerro-agustin-almendra",
      name: "Agustín Almendra",
      club: "Cerro Porteño",
      country: "AR",
      position: "MEI",
      source: "https://www.cerro.com.py/",
    },
    "O elenco oficial consultado lista Almendra no Cerro Porteño, não no San Lorenzo. A apresentação em julho de 2026 foi noticiada com vínculo de três temporadas.",
    "https://www.vssports.com.py/versus/2026/07/17/cerro-porteno-anuncia-oficialmente-a-agustin-almendra",
    "2026-07-17",
    "Confirmar condição para negociação, taxa e salário. A chegada recente não comprova indisponibilidade, mas impede tratá-lo como livre. Ocupa vaga de estrangeiro e exige avaliação do papel defensivo.",
  ),
  {
    ...pending(
      {
        id: "inter-thiago-maia",
        name: "Thiago Maia",
        club: "Internacional",
        country: "BR",
        position: "VOL",
        source:
          "https://internacional.com.br/noticias/masculino/thiago-maia-assina-contrato-definitivo-ate-dezembro-de-2026",
      },
      "O Inter anunciou vínculo definitivo até dezembro de 2026. A permanência em 2027 é uma premissa deste estudo, não uma renovação confirmada.",
      "https://internacional.com.br/noticias/masculino/thiago-maia-assina-contrato-definitivo-ate-dezembro-de-2026",
      "2024-07-03",
      "Titular de referência para procurar uma reserva. Não é candidato a ser a própria reserva. Confirmar permanência para 2027.",
    ),
    ownedByInter: true,
    financial:
      "Elenco próprio no cenário: desembolso adicional de contratação zero. Salário e eventual custo de renovação não são zero e precisam de análise separada.",
  },
  pending(
    {
      id: "juventude-messias",
      name: "Messias",
      club: "Juventude",
      country: "BR",
      position: "ZAG",
      source:
        "https://www.juventude.com.br/blog/messias-e-do-ju-zagueiro-e-a-nova-contratacao-para-2026",
    },
    "O próprio Juventude anunciou contrato até o final de 2027. Não é tratado como atleta livre.",
    "https://www.juventude.com.br/blog/messias-e-do-ju-zagueiro-e-a-nova-contratacao-para-2026",
    "2025-12-24",
    "Confirmar liberação, taxa e salário. Revisar sequência de jogos e condição física para o horizonte pretendido; contrato vigente exige negociação com o clube.",
  ),
  {
    ...pending(
      {
        id: "inter-maripan",
        name: "Maripán",
        club: "Internacional",
        country: "CL",
        position: "ZAG",
        source:
          "https://loja.internacional.com.br/noticias/masculino/guillermo-maripan-e-o-novo-reforco-do-internacional",
      },
      "O próprio Internacional anunciou sua contratação em 01/07/2026, com vínculo até dezembro de 2028. Entra como alternativa do elenco, não como nova contratação.",
      "https://loja.internacional.com.br/noticias/masculino/guillermo-maripan-e-o-novo-reforco-do-internacional",
      "2026-07-01",
      "Ocupa vaga de estrangeiro ao substituir Mercado. A condição de elenco próprio dispensa taxa adicional, não salário ou avaliação esportiva.",
    ),
    ownedByInter: true,
    financial:
      "Alternativa do próprio Inter: desembolso adicional de contratação zero. Não se registra como nova compra nem como jogador sem salário.",
  },
  pending(
    {
      id: "atletico-lyanco",
      name: "Lyanco",
      club: "Atlético-MG",
      country: "BR",
      position: "ZAG",
      source: "https://atletico.com.br/atleta/lyanco/",
    },
    "O Atlético anunciou renovação até dezembro de 2029. Uma operação depende de aceite do clube e do atleta.",
    "https://atletico.com.br/lyanco-renova-contrato-com-o-atletico/",
    "2025-08-12",
    "Contrato longo não é prova de inviabilidade, mas exige verificar condições de compra ou empréstimo. Nenhuma taxa atual foi confirmada; não reutilizar a compra histórica como preço pedido.",
  ),
  {
    ...pending(
      {
        id: "cruzeiro-joao-marcelo",
        name: "João Marcelo",
        club: "Cruzeiro",
        country: "BR",
        position: "ZAG",
        source:
          "https://ge.globo.com/futebol/times/cruzeiro/noticia/2024/06/24/cruzeiro-registra-contrato-definitivo-de-joao-marcelo.ghtml",
      },
      "Contrato definitivo do Cruzeiro registrado em 2024; prazo divulgado até dezembro de 2028. Confirmar condições para compra ou empréstimo.",
      "https://ge.globo.com/futebol/times/cruzeiro/noticia/2024/06/24/cruzeiro-registra-contrato-definitivo-de-joao-marcelo.ghtml",
      "2024-06-24",
      "Há notícia de lesão no joelho em outubro de 2026 e previsão de retorno em 2027. Exigir atualização médica para o horizonte do estudo; não presumir recuperação ou preço menor por lesão.",
    ),
    additionalSources: [
      {
        label: "Lesão e previsão de retorno noticiadas",
        publishedOn: "2026-11-04",
        url: "https://ge.globo.com/futebol/times/cruzeiro/noticia/2026/11/04/escalacao-do-cruzeiro-artur-jorge-tera-quatro-mudancas-para-duelo-direto-com-bahia-veja-provavel-time.ghtml",
      },
    ],
  },
];
