import { load } from "cheerio";
import { mkdir, writeFile } from "node:fs/promises";
const articles = [
  {
    id: "palmeiras-roque",
    clubId: "palmeiras",
    category: "Futebol brasileiro",
    date: "2026-01-29",
    title: "Vitor Roque comenta seu primeiro gol na temporada",
    summary:
      "Em janeiro, o atacante falou sobre confiança e preparação após marcar contra o Atlético-MG. Relato histórico para contextualizar sua análise do jogador.",
    url: "https://www.palmeiras.com.br/noticias/palmeiras-se-reapresenta-e-vitor-roque-comenta-primeiro-gol-na-temporada/",
    playerId: "palmeiras-vitor-roque",
  },
  {
    id: "flamengo-pedro",
    clubId: "flamengo",
    category: "Futebol brasileiro",
    date: "2026-11-04",
    title: "Pedro marca duas vezes em vitória do Flamengo sobre o Grêmio",
    summary:
      "O clube registrou a vitória por 3 a 1 no Maracanã, com dois gols de Pedro e um de Samuel Lino. Consulte o relato oficial para embasar sua avaliação.",
    url: "https://www.flamengo.com.br/noticias/futebol/flamengo-vence-o-gremio-no-maracana-e-amplia-vantagem-na-lideranca-do-brasileirao",
    playerId: "flamengo-pedro",
  },
  {
    id: "inter-trabalho",
    clubId: "inter",
    category: "Futebol brasileiro",
    date: "2026-11-13",
    title: "Inter mantém a preparação durante a Data Fifa",
    summary:
      "O clube relata a rotina de trabalho no CT durante a pausa no calendário. O contexto de preparação pode ajudar a acompanhar o elenco.",
    url: "https://www.internacional.com.br/noticias/masculino/data-fifa-de-trabalho-intenso-no-ct",
    playerId: "inter-alan-patrick",
  },
  {
    id: "inter-vasco",
    clubId: "inter",
    category: "Futebol brasileiro",
    date: "2026-11-12",
    title: "Colorado trabalha de olho no confronto com o Vasco",
    summary:
      "A equipe segue a preparação para o próximo compromisso. Consulte o relato oficial para acompanhar os detalhes dos treinamentos.",
    url: "https://www.internacional.com.br/noticias/masculino/equipe-se-prepara-para-duelo-com-o-vasco",
    playerId: "inter-alerrandro",
  },
  {
    id: "gremio-villasanti",
    clubId: "gremio",
    category: "Futebol brasileiro",
    date: "2026-08-05",
    title: "Villasanti fala sobre o compromisso com o Grêmio",
    summary:
      "O meio-campista comentou sua relação com o clube em declaração divulgada pelo Tricolor. A matéria integra o arquivo de notícias selecionadas.",
    url: "https://gremio.net/noticias/detalhes/30653/villasanti--a-camisa-do-gremio-esta-acima-de-tudo",
    playerId: "gremio-villasanti",
  },
  {
    id: "gremio-marlon",
    clubId: "gremio",
    category: "Futebol brasileiro",
    date: "2026-07-30",
    title: "Marlon comenta seu retorno ao futebol",
    summary:
      "O lateral falou sobre a recuperação e a volta às atividades em entrevista publicada pelo clube.",
    url: "https://gremio.net/noticias/detalhes/30643/marlon--voltei-a-fazer-o-que-amo",
    playerId: "gremio-marlon",
  },
  {
    id: "inter-alerrandro",
    clubId: "inter",
    category: "Transferências",
    date: "2026-02-02",
    title: "Alerrandro recebe a camisa 9 em apresentação no Inter",
    summary:
      "O atacante foi apresentado no Beira-Rio e concedeu entrevista sobre sua chegada. Uma referência histórica para contextualizar a trajetória do jogador.",
    url: "https://internacional.com.br/noticias/masculino/alerrandro-e-apresentado-e-recebe-a-camisa-9",
    playerId: "inter-alerrandro",
  },
  {
    id: "gremio-carlos",
    clubId: "gremio",
    category: "Transferências",
    date: "2025-07-23",
    title: "Grêmio oficializa a chegada de Carlos Vinícius",
    summary:
      "O anúncio oficial registra a contratação do centroavante. Esta notícia é de julho de 2025 e aparece como referência histórica, não como negociação atual.",
    url: "https://gremio.net/noticias/detalhes/29131/carlos-vinicius-e-o-novo-reforco-do-gremio",
    playerId: "gremio-carlos-vinicius",
  },
];
await mkdir("public/news", { recursive: true });
for (const article of articles) {
  const response = await fetch(article.url, {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error(`${response.status} ${article.url}`);
  const $ = load(await response.text());
  const image = $('meta[property="og:image"]').attr("content");
  article.publisher = {
    inter: "Sport Club Internacional",
    gremio: "Grêmio FBPA",
    palmeiras: "Sociedade Esportiva Palmeiras",
    flamengo: "Clube de Regatas do Flamengo",
  }[article.clubId];
  article.checkedAt = "2026-11-15";
  article.photo = null;
  if (image) {
    try {
      const r = await fetch(new URL(image, article.url), {
        signal: AbortSignal.timeout(20000),
      });
      if (r.ok) {
        article.photo = `/news/${article.id}.jpg`;
        await writeFile(
          `public${article.photo}`,
          new Uint8Array(await r.arrayBuffer()),
        );
      }
    } catch {
      console.log(`Sem imagem: ${article.id}`);
    }
  }
}
await writeFile(
  "src/content/news.json",
  JSON.stringify(
    articles.sort((a, b) => b.date.localeCompare(a.date)),
    null,
    2,
  ) + "\n",
);
console.log(`Importadas ${articles.length} notícias com fonte e data.`);
