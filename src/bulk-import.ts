import { players } from "./data.ts";
import type { Player } from "./data.ts";
import { parseState } from "./domain.ts";
import type { AppState } from "./domain.ts";
import { planKey, referenceInBrl, assessmentKey } from "./recommendation.ts";
import { compatible, getSlots } from "./formations.ts";
import type {
  ExternalReference,
  CostPlan,
  ScoutingAssessment,
} from "./recommendation.ts";

export type BulkDefaults = {
  provider: ExternalReference["provider"];
  currency: ExternalReference["currency"];
  asOf: string;
  source: string;
  conditions: string;
  rightsPct: number;
  amountUnit: "millions" | "units";
  locale: "pt-BR" | "en-US";
  rateToBrl: string;
  fxDate: string;
  fxSource: string;
};
export type BulkRow = {
  line: number;
  raw: Record<string, string>;
  player: Player | null;
  error: string | null;
  reference?: ExternalReference;
  plan?: CostPlan;
  existing: boolean;
};
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const aliases: Record<string, string[]> = {
  id: ["id", "playerid", "jogadorid"],
  name: ["jogador", "nome", "name", "player", "playername", "fullname"],
  club: ["clube", "club", "team", "time"],
  low: [
    "valormin",
    "valorminimo",
    "minimum",
    "minvalue",
    "low",
    "valuationmin",
  ],
  high: [
    "valormax",
    "valormaximo",
    "maximum",
    "maxvalue",
    "high",
    "valuationmax",
  ],
  value: [
    "valor",
    "value",
    "marketvalue",
    "valuation",
    "xtv",
    "expectedtransfervalue",
  ],
  provider: ["fornecedor", "provider"],
  currency: ["moeda", "currency"],
  date: ["data", "date", "asof", "valuationdate"],
  source: ["fonte", "source", "sourceurl", "url"],
  conditions: ["condicoes", "conditions", "assumptions"],
  rights: ["direitos", "rightspct", "rights", "percentual"],
  fee: ["taxa", "transferfee", "fee"],
  extras: ["despesas", "extras", "upfrontextras"],
  wage: ["salariomil", "salario", "monthlywagethousands"],
  costSource: ["fontecusto", "costsource"],
  costNote: ["notacusto", "costnote"],
  rate: ["cambio", "ratetobrl", "fxrate"],
  fxDate: ["datacambio", "fxdate"],
  fxSource: ["fontecambio", "fxsource"],
};
function column(s: string) {
  const normalized = normalize(s);
  return (
    Object.keys(aliases).find((k) => aliases[k].includes(normalized)) ?? null
  );
}

export function readDelimited(
  input: string,
  limits = { maxChars: 2_000_000, maxRows: 10_000 },
): string[][] {
  if (input.length > limits.maxChars)
    throw Error(`Use um arquivo de até ${limits.maxChars / 1_000_000} MB.`);
  const text = input.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/)[0];
  const counts = [",", ";", "\t"]
    .map((separator) => {
      let inside = false,
        count = 0;
      for (let i = 0; i < first.length; i++) {
        if (first[i] === '"') {
          if (inside && first[i + 1] === '"') i++;
          else inside = !inside;
        } else if (!inside && first[i] === separator) count++;
      }
      return { separator, count };
    })
    .sort((a, b) => b.count - a.count);
  const separator = counts[0].separator;
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    afterQuote = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          afterQuote = true;
        }
      } else cell += c;
      continue;
    }
    if (c === '"') {
      if (cell.trim() || afterQuote)
        throw Error("Aspas em posição inválida na planilha.");
      quoted = true;
      continue;
    }
    if (c === separator) {
      row.push(cell.trim());
      cell = "";
      afterQuote = false;
      continue;
    }
    if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
      afterQuote = false;
      if (rows.length > limits.maxRows + 1)
        throw Error("Use até 10 mil linhas por importação.");
      continue;
    }
    if (afterQuote && !/\s/.test(c))
      throw Error("Conteúdo após fechamento de aspas.");
    cell += c;
  }
  if (quoted) throw Error("Há aspas sem fechamento na planilha.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length > limits.maxRows + 1)
    throw Error("Número de linhas acima do limite permitido.");
  if (rows.length < 2)
    throw Error("Inclua um cabeçalho e pelo menos uma linha de dados.");
  return rows;
}
export function bulkNumber(value: string, locale: BulkDefaults["locale"]) {
  let s = value
    .trim()
    .replace(/^(R\$|US\$|€|BRL|USD|EUR)\s*/i, "")
    .replace(/\s/g, "");
  if (!s) return null;
  if (locale === "pt-BR")
    s = s.replace(/\.(?=\d{3}(?:\.|,|$))/g, "").replace(",", ".");
  else s = s.replace(/,(?=\d{3}(?:,|\.|$))/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(s))
    throw Error(`Número não reconhecido: ${value}. Confira formato e unidade.`);
  const n = Number(s);
  if (!Number.isFinite(n)) throw Error("Número fora do limite.");
  return n;
}
function isoDate(value: string, locale: BulkDefaults["locale"]) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const m = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return value;
  const month = locale === "pt-BR" ? m[2] : m[1];
  const day = locale === "pt-BR" ? m[1] : m[2];
  return `${m[3]}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}
export function previewBulk(
  input: string,
  defaults: BulkDefaults,
  state: AppState,
  overrides: Record<number, string> = {},
): BulkRow[] {
  const grid = readDelimited(input);
  const columns = grid[0].map(column);
  const used = columns.filter(Boolean);
  if (new Set(used).size !== used.length)
    throw Error(
      "Há duas colunas que representam o mesmo campo. Use apenas uma por campo.",
    );
  if (!used.includes("id") && !used.includes("name"))
    throw Error("Inclua a coluna jogador ou id.");
  if (!["value", "low", "fee", "extras", "wage"].some((c) => used.includes(c)))
    throw Error(
      "Não encontrei valores ou custos. Use valor, valor_min, taxa, despesas ou salario_mil.",
    );
  return grid.slice(1).map((cells, index) => {
    const line = index + 2;
    const raw = Object.fromEntries(
      columns.flatMap((c, i) => (c ? [[c, cells[i] ?? ""]] : [])),
    );
    const explicitlyMapped = Object.hasOwn(overrides, line);
    let player = explicitlyMapped
      ? (players.find((p) => p.real && p.id === overrides[line]) ?? null)
      : (players.find((p) => p.real && p.id === raw.id) ?? null);
    if (!explicitlyMapped && !player && raw.name) {
      let candidates = players.filter(
        (p) =>
          p.real &&
          (normalize(p.name) === normalize(raw.name) ||
            normalize(
              state.recommendation.references[p.id]?.externalName ?? "___",
            ) === normalize(raw.name)),
      );
      if (raw.club)
        candidates = candidates.filter(
          (p) => normalize(p.club) === normalize(raw.club!),
        );
      if (candidates.length === 1) player = candidates[0];
    }
    const base: BulkRow = {
      line,
      raw,
      player,
      error: null,
      existing:
        !!player &&
        (!!state.recommendation.references[player.id] ||
          !!state.recommendation.plans[planKey(state, player.id)]),
    };
    if (cells.length > grid[0].length)
      return {
        ...base,
        error: "Mais células que colunas; confira separador e aspas.",
      };
    if (!player)
      return {
        ...base,
        error:
          "Jogador não associado. Escolha o nome do catálogo ou ignore esta linha.",
      };
    try {
      const num = (key: string) => bulkNumber(raw[key] ?? "", defaults.locale);
      const amount = (key: string) => {
        const value = num(key);
        return value === null
          ? null
          : defaults.amountUnit === "units"
            ? value / 1e6
            : value;
      };
      const low = amount("low") ?? amount("value");
      const high = amount("high") ?? low;
      const updatedAt = new Date().toISOString();
      let reference: ExternalReference | undefined;
      if (low !== null) {
        const currency = (
          raw.currency || defaults.currency
        ).toUpperCase() as ExternalReference["currency"];
        const provider = raw.provider || defaults.provider;
        const matchedProvider = ["CIES", "TransferRoom", "Outro"].find(
          (p) => normalize(p) === normalize(provider),
        );
        if (!matchedProvider)
          throw Error("Fornecedor deve ser CIES, TransferRoom ou Outro.");
        const rate = raw.rate || defaults.rateToBrl;
        reference = {
          provider: matchedProvider as ExternalReference["provider"],
          currency,
          low,
          high: high!,
          asOf: isoDate(raw.date || defaults.asOf, defaults.locale),
          source: raw.source || defaults.source,
          conditions: raw.conditions || defaults.conditions,
          rightsPct: num("rights") ?? defaults.rightsPct,
          rateToBrl: currency === "BRL" ? 1 : bulkNumber(rate, defaults.locale),
          fxDate:
            currency === "BRL"
              ? null
              : raw.fxDate || defaults.fxDate
                ? isoDate(raw.fxDate || defaults.fxDate, defaults.locale)
                : null,
          fxSource: currency === "BRL" ? "" : raw.fxSource || defaults.fxSource,
          updatedAt,
          entry: "import",
          ...(raw.name ? { externalName: raw.name } : {}),
        };
        if (!reference.asOf || !reference.source)
          throw Error("Informe data e fonte na linha ou nos dados comuns.");
      }
      const hasPlan = ["fee", "extras", "wage"].some((k) =>
        (raw[k] ?? "").trim(),
      );
      let plan: CostPlan | undefined;
      if (hasPlan) {
        const old = state.recommendation.plans[planKey(state, player.id)];
        plan = {
          transferFee: amount("fee") ?? old?.transferFee ?? null,
          upfrontExtras: amount("extras") ?? old?.upfrontExtras ?? null,
          monthlyWageThousands:
            num("wage") ?? old?.monthlyWageThousands ?? null,
          rightsPct: num("rights") ?? old?.rightsPct ?? defaults.rightsPct,
          source: raw.costSource || old?.source || "",
          note:
            raw.costNote ||
            old?.note ||
            `Plano importado da planilha, linha ${line}. Campos vazios não representam zero.`,
          updatedAt,
        };
      }
      if (!reference && !plan)
        throw Error("Linha sem valor nem custo preenchido.");
      parseState({
        ...state,
        recommendation: {
          ...state.recommendation,
          references: {
            ...state.recommendation.references,
            ...(reference ? { [player.id]: reference } : {}),
          },
          plans: {
            ...state.recommendation.plans,
            ...(plan ? { [planKey(state, player.id)]: plan } : {}),
          },
        },
      });
      return { ...base, reference, plan };
    } catch (e) {
      return { ...base, error: (e as Error).message };
    }
  });
}
export function applyBulk(
  state: AppState,
  rows: BulkRow[],
  selected: number[],
  options: {
    overwrite: boolean;
    simulateFromReference: boolean;
    extras: number | null;
  },
): AppState {
  const chosen = rows.filter((r) => selected.includes(r.line));
  if (!chosen.length) throw Error("Selecione pelo menos uma linha válida.");
  const recommendation = structuredClone(state.recommendation);
  const seen = new Set<string>();
  for (const row of chosen) {
    if (row.error || !row.player)
      throw Error(`Linha ${row.line}: ${row.error ?? "jogador ausente"}`);
    const id = row.player.id;
    if (seen.has(id))
      throw Error(
        `Há duas linhas selecionadas para ${row.player.name}. Escolha uma.`,
      );
    seen.add(id);
    const key = planKey(state, id);
    if (
      !options.overwrite &&
      ((row.reference && recommendation.references[id]) ||
        (row.plan && recommendation.plans[key]))
    )
      throw Error(
        `${row.player.name} já tem dados. Autorize a substituição ou desmarque a linha.`,
      );
    if (row.reference) recommendation.references[id] = row.reference;
    if (row.plan) recommendation.plans[key] = row.plan;
    if (options.simulateFromReference && row.reference && !row.plan) {
      if (recommendation.plans[key] && !options.overwrite)
        throw Error(
          `${row.player.name} já tem um plano de custo. Autorize a substituição ou desative a simulação em lote.`,
        );
      const converted = referenceInBrl(
        row.reference,
        state.recommendation.policy.maxReferenceAgeDays,
      );
      if (converted.midpoint === null)
        throw Error(
          `${row.player.name}: ${converted.reason}. Não é possível criar o cenário de custo.`,
        );
      if (row.reference.rightsPct !== 100)
        throw Error(
          "A hipótese de compra em lote exige referência para 100% dos direitos.",
        );
      if (
        options.extras === null ||
        options.extras < 0 ||
        !Number.isFinite(options.extras)
      )
        throw Error(
          "Informe as despesas iniciais da hipótese; zero somente se você assumir esse cenário.",
        );
      recommendation.plans[key] = {
        transferFee: Number(converted.midpoint.toFixed(8)),
        upfrontExtras: options.extras,
        monthlyWageThousands:
          recommendation.plans[key]?.monthlyWageThousands ?? null,
        rightsPct: 100,
        source: "",
        note: `HIPÓTESE DE SIMULAÇÃO: taxa igual à referência central ${row.reference.provider} de ${row.reference.asOf}; não representa preço pedido ou custo confirmado. Despesas iniciais definidas pela equipe em lote.`,
        updatedAt: new Date().toISOString(),
      };
    }
  }
  return parseState({ ...state, recommendation });
}
export function referenceTemplate(scope: Player[]) {
  const header = ["id", "jogador", "clube", "valor"];
  const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return (
    "\uFEFF" +
    [header, ...scope.map((p) => [p.id, p.name, p.club, ""])]
      .map((row) => row.map(escape).join(";"))
      .join("\r\n")
  );
}

export type AssessmentScores = Pick<
  ScoutingAssessment,
  "tactical" | "need" | "opinion" | "project"
>;
export function applyAssessmentBatch(
  state: AppState,
  slotId: string,
  rows: { id: string; scores: AssessmentScores }[],
  mode: "full" | "opinion-financial" | "opinion",
  note: string,
  source: string,
): AppState {
  if (!rows.length) throw Error("Selecione os jogadores que deseja avaliar.");
  const slot = getSlots(state.formation).find((s) => s.id === slotId);
  if (!slot) throw Error("Vaga inválida.");
  const recommendation = structuredClone(state.recommendation);
  const seen = new Set<string>();
  if (mode !== "full")
    recommendation.policy.weights =
      mode === "opinion"
        ? { tactical: 0, need: 0, opinion: 100, financial: 0, project: 0 }
        : { tactical: 0, need: 0, opinion: 70, financial: 30, project: 0 };
  for (const row of rows) {
    const p = players.find((p) => p.id === row.id && p.real);
    if (!p || !compatible(p, slot) || seen.has(row.id))
      throw Error("Confira os jogadores e a compatibilidade com a vaga.");
    seen.add(row.id);
    const key = assessmentKey(state, slotId, row.id);
    const old = recommendation.assessments[key];
    if (Object.values(row.scores).every((v) => v === null))
      throw Error(`Preencha pelo menos uma nota para ${p.name}.`);
    const argument = note.trim() || old?.note;
    if (!argument)
      throw Error("Informe a justificativa comum às linhas selecionadas.");
    recommendation.assessments[key] = {
      ...row.scores,
      note: argument,
      source: source.trim() || old?.source || "",
      updatedAt: new Date().toISOString(),
    };
  }
  return parseState({ ...state, recommendation });
}
