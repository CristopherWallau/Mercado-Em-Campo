/**
 * Desenha o diagrama ER do banco (db/mercado-em-campo.sqlite) em SVG/HTML,
 * no estilo "uma cor por ligação, tabelas agrupadas por assunto".
 * Lê o esquema real (PRAGMA), então acompanha qualquer mudança no schema.sql.
 *
 *   node scripts/build-er-diagram.mjs   → docs/diagrama-er.svg e .html
 */
import { DatabaseSync } from "node:sqlite";
import { writeFileSync } from "node:fs";

const db = new DatabaseSync("db/mercado-em-campo.sqlite", { readOnly: true });

// Grupos (cor do cabeçalho) e posição de cada tabela em colunas.
const groups = {
  prov: { name: "proveniência", fill: "#e6edf8", line: "#9fb5d9" },
  cad: { name: "cadastro", fill: "#e1f1ec", line: "#93c7b6" },
  des: { name: "desempenho", fill: "#f6eedf", line: "#d6b98a" },
  mer: { name: "mercado", fill: "#fbe8e4", line: "#e0a596" },
  ava: { name: "avaliação", fill: "#ece6f7", line: "#b5a3dc" },
  ctx: { name: "contexto", fill: "#fdf3d8", line: "#e3c66f" },
  uso: { name: "uso do app", fill: "#eaf2e2", line: "#a8c88c" },
  view: { name: "view · conta pronta", fill: "#f1f1f1", line: "#b9b9b9" },
};
const layout = [
  [["fonte", "prov"], ["coleta", "prov"], ["usuario", "uso"]],
  [["liga", "cad"], ["clube", "cad"], ["contrato", "cad"]],
  [["jogador", "cad"], ["estatistica_temporada", "des"]],
  [["transferencia", "mer"], ["valor_mercado", "mer"], ["metodo_avaliacao", "ava"]],
  [["avaliacao_mc", "ava"], ["funcao", "ava"], ["funcao_metrica", "ava"]],
  [["cenario", "uso"], ["cenario_escalacao", "uso"], ["cenario_troca", "uso"], ["noticia", "ctx"]],
  [["v_nota_mc", "view"], ["v_nivel_esportivo", "view"], ["v_comparaveis_posicao_idade", "view"]],
];
const subtitles = {
  fonte: "de onde vem cada dado",
  coleta: "uma linha por execução do ETL",
  usuario: "conta no app",
  liga: "força da liga ajusta estatísticas",
  clube: "clubes do catálogo",
  contrato: "vínculo, multa e salário",
  jogador: "um ID estável por atleta",
  estatistica_temporada: "base do nível e do encaixe",
  transferencia: "comparáveis com taxa conhecida",
  valor_mercado: "histórico: simbólico → automático",
  metodo_avaliacao: "pesos versionados da nota MC",
  avaliacao_mc: "componentes + nota + origem",
  funcao: "perfil que o clube procura",
  funcao_metrica: "métricas e pesos da função",
  cenario: "simulação do usuário",
  cenario_escalacao: "11 vagas",
  cenario_troca: "histórico de trocas",
  noticia: "manchetes ligadas a clube/jogador",
  v_nota_mc: "nota MC ponderada",
  v_nivel_esportivo: "percentil por posição",
  v_comparaveis_posicao_idade: "faixa de valor por idade",
};

// Geometria
const W = 262, HEAD = 36, ROW = 17, VGAP = 34, TOP_PAD = 120;
const tables = new Map();
layout.forEach((col, c) =>
  col.forEach(([name, group]) => {
    const cols = db.prepare(`PRAGMA table_info(${name})`).all();
    const fks = db.prepare(`PRAGMA foreign_key_list(${name})`).all();
    const uniques = db
      .prepare(`PRAGMA index_list(${name})`)
      .all()
      .filter((i) => i.unique && i.origin === "u")
      .flatMap((i) => db.prepare(`PRAGMA index_info(${i.name})`).all().map((x) => x.name));
    tables.set(name, { name, group, c, cols, fks, uniques, h: HEAD + cols.length * ROW + 8 });
  }),
);

// Ligações (FK → PK). Ligações para "fonte" ficam cinza tracejadas.
const palette = ["#e4572e", "#2e86de", "#17a589", "#8e44ad", "#d4ac0d", "#c0392b", "#1abc9c", "#e67e22", "#3949ab", "#d81b60", "#43a047", "#00838f", "#6d4c41", "#f06292", "#7cb342", "#5e35b1"];
const edges = [];
for (const t of tables.values())
  for (const fk of t.fks) {
    const target = tables.get(fk.table);
    if (!target) continue;
    const col = t.cols.find((x) => x.name === fk.from);
    edges.push({
      from: t, to: target, fromCol: fk.from, toCol: fk.to ?? "id",
      nullable: !col.notnull && !col.pk,
      prov: fk.table === "fonte",
    });
  }
let colorIndex = 0;
for (const e of edges) e.color = e.prov ? "#a0a7ad" : palette[colorIndex++ % palette.length];

// Canais: gap[c] fica à direita da coluna c. Cada ligação reserva uma faixa.
const gapUse = layout.map(() => []);
let lanes = 0;
for (const e of edges) {
  const sc = e.from.c, tc = e.to.c;
  e.gaps = [];
  if (sc === tc) e.gaps.push(sc);
  else if (Math.abs(sc - tc) === 1) e.gaps.push(Math.min(sc, tc));
  else {
    e.gaps.push(tc > sc ? sc : sc - 1, tc > sc ? tc - 1 : tc);
    e.lane = lanes++;
  }
  e.slots = e.gaps.map((g) => gapUse[g].push(e) - 1);
}
const SLOT = 7;
const gapWidth = gapUse.map((u) => 46 + u.length * SLOT);
const colX = [];
let x = 40;
layout.forEach((_, c) => {
  colX[c] = x;
  x += W + gapWidth[c];
});
const width = x;
const laneY = (i) => TOP_PAD + i * 6;
const y0 = TOP_PAD + lanes * 6 + 34;
layout.forEach((col, c) => {
  let y = y0;
  for (const [name] of col) {
    const t = tables.get(name);
    t.x = colX[c];
    t.y = y;
    y += t.h + VGAP;
  }
});
const height = Math.max(...[...tables.values()].map((t) => t.y + t.h)) + 40;
const gapX = (g, slot) => colX[g] + W + 23 + slot * SLOT;
const rowY = (t, col) => t.y + HEAD + t.cols.findIndex((x) => x.name === col) * ROW + ROW / 2;

// SVG
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const out = [];
const line = (pts, color, dashed) =>
  out.push(`<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="${dashed ? 1 : 1.5}"${dashed ? ' stroke-dasharray="4 3"' : ""} stroke-linejoin="round"/>`);
function crowFoot(xEdge, y, dir, color, optional) {
  // "muitos": três traços abrindo na borda da tabela; círculo = pode ficar vazio
  const tip = xEdge + dir * 12;
  out.push(`<path d="M${tip},${y} L${xEdge},${y - 5} M${tip},${y} L${xEdge},${y} M${tip},${y} L${xEdge},${y + 5}" stroke="${color}" stroke-width="1.5" fill="none"/>`);
  if (optional) out.push(`<circle cx="${xEdge + dir * 17}" cy="${y}" r="3.2" fill="#fff" stroke="${color}" stroke-width="1.3"/>`);
  else out.push(`<path d="M${xEdge + dir * 16},${y - 5} V${y + 5}" stroke="${color}" stroke-width="1.5"/>`);
}
function oneMark(xEdge, y, dir, color) {
  out.push(`<path d="M${xEdge + dir * 6},${y - 5} V${y + 5} M${xEdge + dir * 10},${y - 5} V${y + 5}" stroke="${color}" stroke-width="1.5"/>`);
}
for (const e of edges) {
  const s = e.from, t = e.to;
  const sy = rowY(s, e.fromCol), ty = rowY(t, e.toCol);
  const sc = s.c, tc = t.c;
  const right = (tb) => tb.x + W, left = (tb) => tb.x;
  let pts, sDir, tDir, sEdge, tEdge;
  if (sc === tc) {
    const gx = gapX(e.gaps[0], e.slots[0]);
    sEdge = right(s); tEdge = right(t); sDir = 1; tDir = 1;
    pts = [[sEdge, sy], [gx, sy], [gx, ty], [tEdge, ty]];
  } else if (tc > sc) {
    sEdge = right(s); tEdge = left(t); sDir = 1; tDir = -1;
    const g1 = gapX(e.gaps[0], e.slots[0]);
    if (e.gaps.length === 1) pts = [[sEdge, sy], [g1, sy], [g1, ty], [tEdge, ty]];
    else {
      const g2 = gapX(e.gaps[1], e.slots[1]), L = laneY(e.lane);
      pts = [[sEdge, sy], [g1, sy], [g1, L], [g2, L], [g2, ty], [tEdge, ty]];
    }
  } else {
    sEdge = left(s); tEdge = right(t); sDir = -1; tDir = 1;
    const g1 = gapX(e.gaps[0], e.slots[0]);
    if (e.gaps.length === 1) pts = [[sEdge, sy], [g1, sy], [g1, ty], [tEdge, ty]];
    else {
      const g2 = gapX(e.gaps[1], e.slots[1]), L = laneY(e.lane);
      pts = [[sEdge, sy], [g1, sy], [g1, L], [g2, L], [g2, ty], [tEdge, ty]];
    }
  }
  line(pts, e.color, e.prov);
  crowFoot(sEdge, sy, sDir, e.color, e.nullable);
  oneMark(tEdge, ty, tDir, e.color);
}
for (const t of tables.values()) {
  const g = groups[t.group];
  const view = t.group === "view";
  out.push(`<g>`);
  out.push(`<rect x="${t.x}" y="${t.y}" width="${W}" height="${t.h}" rx="4" fill="#fff" stroke="${g.line}" stroke-width="1"${view ? ' stroke-dasharray="5 3"' : ""}/>`);
  out.push(`<path d="M${t.x},${t.y + 4} a4,4 0 0 1 4,-4 h${W - 8} a4,4 0 0 1 4,4 v${HEAD - 4} h-${W} z" fill="${g.fill}"/>`);
  out.push(`<line x1="${t.x}" y1="${t.y + HEAD}" x2="${t.x + W}" y2="${t.y + HEAD}" stroke="${g.line}"/>`);
  out.push(`<text x="${t.x + W / 2}" y="${t.y + 15}" class="tname">${esc(t.name)}</text>`);
  out.push(`<text x="${t.x + W / 2}" y="${t.y + 28}" class="tsub">${esc(g.name)} · ${esc(subtitles[t.name] ?? "")}</text>`);
  t.cols.forEach((col, i) => {
    const y = t.y + HEAD + i * ROW + ROW / 2 + 3.5;
    const isFk = t.fks.some((f) => f.from === col.name);
    const tags = [col.pk ? "PK" : "", isFk ? "FK" : "", t.uniques.includes(col.name) ? "UK" : ""].filter(Boolean);
    if (i % 2) out.push(`<rect x="${t.x + 1}" y="${t.y + HEAD + i * ROW}" width="${W - 2}" height="${ROW}" fill="#fafafa"/>`);
    out.push(`<text x="${t.x + 8}" y="${y}" class="tag">${tags.map((tg) => `<tspan class="t${tg}">${tg} </tspan>`).join("")}</text>`);
    out.push(`<text x="${t.x + 46}" y="${y}" class="col${col.pk ? " pk" : ""}">${esc(col.name)}</text>`);
    out.push(`<text x="${t.x + W - 8}" y="${y}" class="type">${esc((col.type || (view ? "calculado" : "")).toLowerCase())}${col.notnull || col.pk || view ? "" : " ?"}</text>`);
  });
  out.push(`</g>`);
}

// Legenda
const legend = [];
let lx = 40;
const ly = 62;
const chip = (label, cls, text) => {
  legend.push(`<text x="${lx}" y="${ly}" class="tag"><tspan class="${cls}">${label}</tspan></text><text x="${lx + 22}" y="${ly}" class="leg">${text}</text>`);
  lx += 30 + text.length * 5.6;
};
chip("PK", "tPK", "chave da tabela");
chip("FK", "tFK", "aponta para outra tabela");
chip("UK", "tUK", "valor único (ex.: e-mail)");
legend.push(`<path d="M${lx},${ly - 4} h26 M${lx + 4},${ly - 9} V${ly + 1} M${lx + 8},${ly - 9} V${ly + 1} M${lx + 14},${ly - 4} L${lx + 26},${ly - 9} M${lx + 14},${ly - 4} L${lx + 26},${ly + 1}" stroke="#444" stroke-width="1.4" fill="none"/>`);
legend.push(`<text x="${lx + 32}" y="${ly}" class="leg">um para muitos (traços = um · pé de galinha = muitos · círculo = pode ficar vazio)</text>`);
lx += 470;
legend.push(`<line x1="${lx}" y1="${ly - 4}" x2="${lx + 26}" y2="${ly - 4}" stroke="#a0a7ad" stroke-dasharray="4 3"/><text x="${lx + 32}" y="${ly}" class="leg">ligação com a fonte (proveniência)</text>`);
lx += 230;
legend.push(`<text x="${lx}" y="${ly}" class="leg">"?" no tipo = coluna opcional · cada ligação tem sua cor</text>`);
let gx = 40;
for (const g of Object.values(groups)) {
  legend.push(`<rect x="${gx}" y="${ly + 14}" width="14" height="12" rx="2" fill="${g.fill}" stroke="${g.line}"/><text x="${gx + 20}" y="${ly + 24}" class="leg">${g.name}</text>`);
  gx += 40 + g.name.length * 6;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'Segoe UI', Inter, Arial, sans-serif">
<style>
.title{font-size:20px;font-weight:700;fill:#1f2d27}
.subtitle{font-size:12px;fill:#5f6c64}
.tname{font-size:12.5px;font-weight:700;text-anchor:middle;fill:#1f2d27}
.tsub{font-size:9px;text-anchor:middle;fill:#5f6c64}
.col{font-size:10.5px;fill:#24312b}
.col.pk{font-weight:700}
.type{font-size:9.5px;text-anchor:end;fill:#7a8580;font-family:Consolas,'Cascadia Mono',monospace}
.tag{font-size:8.5px;font-weight:700;font-family:Consolas,'Cascadia Mono',monospace}
.tPK{fill:#b8860b}.tFK{fill:#2e6fd8}.tUK{fill:#7b3fb5}
.leg{font-size:11px;fill:#3d4a44}
</style>
<rect width="100%" height="100%" fill="#ffffff"/>
<text x="40" y="34" class="title">Mercado em Campo · modelo de dados</text>
<text x="420" y="34" class="subtitle">SQLite · gerado de db/schema.sql · ${tables.size} objetos, ${edges.length} ligações</text>
${legend.join("\n")}
${out.join("\n")}
</svg>`;
writeFileSync("docs/diagrama-er.svg", svg);
writeFileSync(
  "docs/diagrama-er.html",
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Mercado em Campo · diagrama ER</title>
<style>@page{size:${width}px ${height}px;margin:0}html,body{margin:0;background:#fff}svg{display:block}</style></head><body>${svg}</body></html>`,
);
console.log(`docs/diagrama-er.svg · ${width}×${height}px · ${tables.size} tabelas/views · ${edges.length} ligações`);
