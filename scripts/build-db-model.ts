/**
 * Gera db/mercado-em-campo.sqlite a partir de db/schema.sql e dos dados que o
 * app já usa (catálogo, transferências, notícias, notas MC). Serve para abrir
 * no DBeaver e ver o modelo com dados reais de exemplo.
 *
 *   node --experimental-strip-types scripts/build-db-model.ts
 */
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { clubs, players } from "../src/data.ts";
import { initialState } from "../src/domain.ts";
import { mcParts, mcReasons, mcWeights } from "../src/mc-scores.ts";
import freeTransfers from "../src/content/free-transfers.json" with { type: "json" };
import news from "../src/content/news.json" with { type: "json" };

const OUT = "db/mercado-em-campo.sqlite";
if (existsSync(OUT)) rmSync(OUT);
const db = new DatabaseSync(OUT);
db.exec(readFileSync("db/schema.sql", "utf8"));
const now = new Date().toISOString();
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const insert = (table: string, row: Record<string, unknown>) => {
  const keys = Object.keys(row);
  db.prepare(
    `INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`,
  ).run(...(keys.map((k) => row[k] ?? null) as never[]));
};

// 1. Fontes
const fontes = [
  ["site-inter", "Site oficial do Internacional", "site_oficial", "https://www.internacional.com.br/equipes/masculino", "uso com link", "por janela"],
  ["site-gremio", "Site oficial do Grêmio", "site_oficial", "https://gremio.net/futebol/", "uso com link", "por janela"],
  ["site-palmeiras", "Site oficial do Palmeiras", "site_oficial", "https://www.palmeiras.com.br/elenco/", "uso com link", "por janela"],
  ["site-flamengo", "Site oficial do Flamengo", "site_oficial", "https://www.flamengo.com.br/futebol/elenco", "uso com link", "por janela"],
  ["tm-datasets", "transfermarkt-datasets (dcaribou)", "dataset", "https://github.com/dcaribou/transfermarkt-datasets", "CC0-1.0", "semanal"],
  ["ge-rss", "RSS do ge por clube", "rss", "https://ge.globo.com/rss/ge/", "manchete + link", "diária"],
  ["google-news", "Google Notícias (RSS de busca)", "rss", "https://news.google.com/rss", "manchete + link", "diária (reserva)"],
  ["pesquisa-ge", "Pesquisa manual de transferências", "manual", "https://ge.globo.com", "uso com link", "por janela"],
  ["curadoria-mc", "Análise da equipe Mercado em Campo", "manual", "https://github.com/CristopherWallau/Mercado-Em-Campo", "interno", "sob demanda"],
] as const;
for (const [id, nome, tipo, url, licenca, frequencia] of fontes)
  insert("fonte", { id, nome, tipo, url, licenca, frequencia });
insert("coleta", { fonte_id: "tm-datasets", iniciada_em: freeTransfers.retrievedAt, terminada_em: freeTransfers.retrievedAt, status: "ok", registros: freeTransfers.deals.length, observacao: "Transferências de clubes brasileiros com taxa conhecida" });
insert("coleta", { fonte_id: "ge-rss", iniciada_em: now, terminada_em: now, status: "ok", registros: 0, observacao: "Exemplo: GitHub Action diário às 06:00" });

// 2. Ligas e clubes
for (const [id, nome, pais, coef] of [
  ["br-a", "Brasileirão Série A", "BR", 1.0],
  ["br-b", "Brasileirão Série B", "BR", 0.75],
  ["ar-1", "Liga Profesional Argentina", "AR", 0.85],
] as const)
  insert("liga", { id, nome, pais, coeficiente_forca: coef });
for (const c of clubs.filter((c) => c.id !== "demo"))
  insert("clube", { id: c.id, nome: c.name, liga_id: "br-a", cor: c.color });

// 3. Jogadores, contratos e valores (somente atletas reais do catálogo)
const real = players.filter((p) => p.real);
const fonteDe = (clubId?: string) =>
  clubId ? `site-${clubId}` : "curadoria-mc";
const contratos: Record<string, { clube?: string; fim?: string; multa?: number }> = {
  "gremio-carlos-vinicius": { clube: "Vasco", multa: 50 },
  "inter-thiago-maia": { fim: "2026-12-31" },
};
for (const p of real) {
  insert("jogador", {
    id: p.id,
    nome: p.name,
    data_nascimento: (p as { birthDate?: string }).birthDate ?? null,
    pais: p.country,
    posicao: p.position,
    foto_url: p.photo,
    fonte_id: fonteDe(p.clubId),
    coletado_em: p.checkedAt,
  });
  const extra = contratos[p.id] ?? {};
  insert("contrato", {
    jogador_id: p.id,
    clube_id: extra.clube ? null : (p.clubId ?? null),
    clube_nome: extra.clube ?? p.club,
    fim: extra.fim ?? null,
    multa_rescisoria: extra.multa ?? null,
    fonte_id: fonteDe(p.clubId),
    coletado_em: p.checkedAt,
  });
  insert("valor_mercado", {
    jogador_id: p.id,
    data_referencia: p.checkedAt,
    tipo: "simbolico",
    valor: p.estimatedFee,
    fonte_id: "curadoria-mc",
  });
}

// 4. Estatísticas: hoje só há o exemplo real de Arce
insert("estatistica_temporada", {
  jogador_id: "rivadavia-alex-arce", temporada: "2026", liga_id: "ar-1",
  minutos: 2525, jogos: 35, gols: 20, assistencias: 1,
  fonte_id: "curadoria-mc", coletado_em: "2026-11-18",
});

// 5. Transferências (comparáveis) do dataset aberto
const byName = new Map(real.map((p) => [norm(p.name), p.id]));
const age = (birth: string, on: string) =>
  (Date.parse(on) - Date.parse(birth)) / (365.25 * 864e5);
for (const d of freeTransfers.deals)
  insert("transferencia", {
    id: d.id,
    jogador_id: byName.get(norm(d.name)) ?? null,
    jogador_nome: d.name,
    posicao: d.position,
    idade_na_data: d.birthDate ? Number(age(d.birthDate, d.date).toFixed(1)) : null,
    data: d.date,
    clube_origem: d.seller,
    clube_destino: d.buyer,
    tipo: "compra",
    taxa: d.feeEur / 1e6,
    moeda: "EUR",
    fonte_id: "tm-datasets",
    url: d.source,
  });

// 6. Método, funções e notas MC
insert("metodo_avaliacao", {
  versao: "nota-mc-v1",
  descricao: "Média ponderada: encaixe na função, nível esportivo e adequação ao projeto",
  peso_encaixe: mcWeights.tactical, peso_nivel: mcWeights.quality, peso_projeto: mcWeights.project,
  criado_em: "2026-11-17",
});
const funcoes = [
  ["ca-pressao", "CA", "Centroavante de pressão", "Finaliza na área e participa da primeira linha de pressão", [["gols", 0.4], ["xg", 0.3], ["duelos_aereos_ganhos", 0.3]]],
  ["vol-cobertura", "VOL", "Volante de cobertura", "Protege a defesa e inicia o jogo com passe curto", [["interceptacoes", 0.5], ["passes_progressivos", 0.5]]],
  ["zag-aereo", "ZAG", "Zagueiro de área", "Forte no jogo aéreo e na marcação de área", [["duelos_aereos_ganhos", 0.6], ["interceptacoes", 0.4]]],
] as const;
for (const [id, posicao, nome, descricao, metricas] of funcoes) {
  insert("funcao", { id, posicao, nome, descricao });
  for (const [metrica, peso] of metricas) insert("funcao_metrica", { funcao_id: id, metrica, peso });
}
const funcaoDe = (pos: string) =>
  ({ CA: "ca-pressao", VOL: "vol-cobertura", MEI: "vol-cobertura", ZAG: "zag-aereo" })[pos] ?? null;
const total = mcWeights.tactical + mcWeights.quality + mcWeights.project;
for (const p of real) {
  const parts = mcParts[p.id];
  insert("avaliacao_mc", {
    jogador_id: p.id,
    funcao_id: parts ? funcaoDe(p.position) : null,
    metodo_versao: "nota-mc-v1",
    encaixe: parts?.tactical ?? null,
    nivel: parts?.quality ?? null,
    projeto: parts?.project ?? null,
    nota_final: parts
      ? Number(((parts.tactical * mcWeights.tactical + parts.quality * mcWeights.quality + parts.project * mcWeights.project) / total).toFixed(2))
      : p.score,
    origem: parts ? "revisada" : "simbolica",
    justificativa: mcReasons[p.id] ?? null,
    revisado_por: parts ? "Equipe Mercado em Campo" : null,
    calculado_em: "2026-11-17",
  });
}

// 7. Notícias (curadoria + manchetes do dia, se já baixadas)
const live = existsSync("public/news-live.json")
  ? JSON.parse(readFileSync("public/news-live.json", "utf8")).articles
  : [];
const ids = new Set(real.map((p) => p.id));
for (const a of [...news, ...live] as Record<string, string | null>[])
  insert("noticia", {
    id: a.id,
    clube_id: a.clubId,
    jogador_id: a.playerId && ids.has(a.playerId) ? a.playerId : null,
    categoria: a.category,
    titulo: a.title,
    resumo: a.summary,
    url: a.url,
    veiculo: a.publisher,
    foto_url: a.photo?.startsWith("http") ? a.photo : null,
    publicada_em: a.date,
    fonte_id: String(a.id).startsWith("live-") ? (a.publisher === "ge" ? "ge-rss" : "google-news") : "curadoria-mc",
  });

// 8. Um usuário fictício e seu cenário, para ilustrar as tabelas de uso
insert("usuario", { id: "usuario-exemplo", nome: "Usuário de exemplo", email: "exemplo@mercadoemcampo.test", senha_hash: "(hash PBKDF2 no app real)", clube_favorito: "inter" });
const s = initialState("inter");
insert("cenario", { usuario_id: "usuario-exemplo", clube_id: "inter", formacao: s.formation, orcamento: s.budget, limite_estrangeiros: s.foreignLimit, atualizado_em: now });
for (const [vaga, jogador] of Object.entries(s.lineup))
  insert("cenario_escalacao", { cenario_id: 1, vaga, jogador_id: jogador && ids.has(jogador) ? jogador : null });
insert("cenario_troca", { cenario_id: 1, vaga: "st", sai_id: "inter-alerrandro", entra_id: "crb-mikael", custo: 13.6, contratado: 1, feita_em: now });

const count = (t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;
console.log(
  ["fonte", "jogador", "contrato", "transferencia", "valor_mercado", "avaliacao_mc", "noticia", "cenario_escalacao"]
    .map((t) => `${t}: ${count(t)}`)
    .join(" · "),
);
db.close();
