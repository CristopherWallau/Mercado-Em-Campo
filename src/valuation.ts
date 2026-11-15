import collection from "./content/transfer-research.json" with { type: "json" };
import type { Player, Position } from "./data.ts";

export type Window = {
  id: string;
  label: string;
  startsOn: string;
  internationalStartsOn: string;
  endsOn: string;
  sourceUrl: string;
};
export type Evidence = {
  url: string;
  publisher: string;
  publishedOn: string | null;
  checkedAt: string;
  type: "official" | "press";
  note: string;
};
export type ResearchDeal = {
  id: string;
  playerName: string;
  catalogPlayerId: string | null;
  position: Position | null;
  age: number | null;
  announcedOn: string | null;
  windowId: string | null;
  windowConfirmed: boolean;
  buyer: string;
  seller: string | null;
  destination: "BR-A" | "BR-U20" | "abroad";
  kind: "permanent" | "loan" | "free" | "unknown";
  rightsPct: number | null;
  fee: {
    amount: number | null;
    currency: "BRL" | "EUR" | "USD";
    basis: "fixed" | "headline" | "accounting-total" | "undisclosed";
    brlMillions: number | null;
    bonuses: number | null;
  };
  review: "reviewed" | "pending" | "conflict";
  evidence: Evidence[];
  notes: string;
};
export type ResearchCollection = {
  version: 1;
  checkedAt: string;
  calendarVerifiedThrough: string;
  windows: Window[];
  deals: ResearchDeal[];
};
export const research = collection as ResearchCollection;
export const METHOD_VERSION = "comparaveis-ca-v1";
export const MIN_COMPARABLES = 3;
export type Target = {
  id: string;
  name: string;
  age: number | null;
  position: Position;
  birthDate?: string | null;
  club: string;
  source?: string;
};
export function todayInBrazil(date = new Date()) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => p.find((v) => v.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function latestClosedWindow(
  asOf = todayInBrazil(),
  windows: Window[] = research.windows,
) {
  return (
    [...windows]
      .filter((w) => w.endsOn < asOf)
      .sort((a, b) => b.endsOn.localeCompare(a.endsOn))[0] ?? null
  );
}
export function ageOn(birthDate: string, on: string) {
  return (
    Number(on.slice(0, 4)) -
    Number(birthDate.slice(0, 4)) -
    Number(on.slice(5) < birthDate.slice(5))
  );
}
export function targetFromPlayer(p: Player): Target {
  return {
    id: p.id,
    name: p.name,
    age: p.age,
    position: p.position,
    birthDate: p.birthDate,
    club: p.club,
    source: p.source,
  };
}
export function globalExclusions(
  d: ResearchDeal,
  window: Window,
  asOf: string,
) {
  const reasons: string[] = [];
  if (d.windowId !== window.id || !d.windowConfirmed)
    reasons.push("Fora do recorte ou janela não confirmada");
  if (d.review === "conflict")
    reasons.push("Valores ou condições em divergência");
  else if (d.review !== "reviewed") reasons.push("Conferência pendente");
  if (d.kind !== "permanent")
    reasons.push(
      d.kind === "loan"
        ? "Empréstimo"
        : d.kind === "free"
          ? "Sem taxa de transferência"
          : "Modalidade não confirmada",
    );
  if (d.destination !== "BR-A") reasons.push("Mercado diferente da Série A");
  if (d.position !== "CA")
    reasons.push("Posição fora do piloto de centroavantes");
  if (d.age === null) reasons.push("Idade na negociação não confirmada");
  if (d.rightsPct !== 100)
    reasons.push(
      d.rightsPct === null
        ? "Percentual dos direitos não confirmado"
        : "Compra parcial dos direitos",
    );
  if (d.fee.basis !== "fixed")
    reasons.push(
      d.fee.basis === "accounting-total"
        ? "Custo contábil inclui outras despesas"
        : "Valor fixo não isolado",
    );
  if (d.fee.brlMillions === null || d.fee.brlMillions <= 0)
    reasons.push("Valor fixo em reais não documentado");
  const eligibleEvidence = d.evidence.filter(
    (e) =>
      e.publishedOn !== null && e.publishedOn <= asOf && e.checkedAt <= asOf,
  );
  if (!eligibleEvidence.length)
    reasons.push("Sem fonte datada disponível na data de análise");
  if (d.announcedOn && d.announcedOn > asOf)
    reasons.push("Negociação posterior à data de análise");
  return reasons;
}
export function estimateTarget(
  target: Target,
  asOf = todayInBrazil(),
  data: ResearchCollection = research,
) {
  const window = latestClosedWindow(asOf, data.windows);
  const age =
    window && target.birthDate
      ? ageOn(target.birthDate, window.endsOn)
      : target.age;
  const normalizedName = (name: string) =>
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  const seenNames = new Set<string>();
  const seenPlayerIds = new Set<string>();
  const matching = window
    ? data.deals
        .filter((d) => d.position === "CA")
        .map((deal) => {
          const reasons = globalExclusions(deal, window, asOf);
          if (
            deal.catalogPlayerId === target.id ||
            deal.id === target.id ||
            normalizedName(deal.playerName) === normalizedName(target.name)
          )
            reasons.push("O próprio jogador não é um comparável independente");
          if (age === null)
            reasons.push("Idade do jogador analisado não confirmada");
          else if (deal.age !== null && Math.abs(deal.age - age) > 4)
            reasons.push("Diferença de idade superior a quatro anos");
          const name = normalizedName(deal.playerName);
          if (!reasons.length) {
            if (
              seenNames.has(name) ||
              (deal.catalogPlayerId && seenPlayerIds.has(deal.catalogPlayerId))
            )
              reasons.push("Jogador já representado por outro comparável");
            else {
              seenNames.add(name);
              if (deal.catalogPlayerId) seenPlayerIds.add(deal.catalogPlayerId);
            }
          }
          return { deal, reasons };
        })
    : [];
  const comparable = matching
    .filter((d) => !d.reasons.length)
    .map((d) => d.deal);
  const values = comparable
    .map((d) => d.fee.brlMillions!)
    .sort((a, b) => a - b);
  const ready =
    !!window &&
    target.position === "CA" &&
    age !== null &&
    values.length >= MIN_COMPARABLES;
  const median = ready
    ? values.length % 2
      ? values[Math.floor(values.length / 2)]
      : (values[values.length / 2 - 1] + values[values.length / 2]) / 2
    : null;
  return {
    target,
    window,
    age,
    method: METHOD_VERSION,
    status:
      target.position !== "CA"
        ? "outside-pilot"
        : ready
          ? "reference"
          : "insufficient",
    comparable,
    matching,
    low: ready ? values[0] : null,
    high: ready ? values.at(-1)! : null,
    median,
    limitations: [
      "Referência exploratória; desempenho e contrato ainda não foram incorporados.",
      "A faixa mostra mínimo e máximo observados, sem probabilidade estatística de acerto.",
      "Não inclui salários, comissões, luvas, impostos ou bônus condicionais.",
    ],
    stale: asOf > data.calendarVerifiedThrough,
  };
}
export function pilotTargets(players: Player[]): Target[] {
  return [
    ...players
      .filter((p) => p.real && p.position === "CA")
      .map(targetFromPlayer),
    {
      id: "vasco-colidio",
      name: "Facundo Colidio",
      age: null,
      position: "CA",
      club: "Vasco",
      source:
        "https://ge.globo.com/futebol/times/vasco/noticia/2026/09/12/pagamentos-futuros-e-atletas-emprestados-vasco-reforca-elenco-na-janela-mesmo-sem-venda-da-saf.ghtml",
    },
    {
      id: "vasco-bruno-duarte",
      name: "Bruno Duarte",
      age: 30,
      position: "CA",
      club: "Vasco",
      source:
        "https://netlusa.com.br/noticias-da-portuguesa/venda-de-atacante-ao-vasco-deve-render-cerca-de-r-100-mil-para-a-lusa",
    },
  ];
}

// Importers fail before publishing a malformed snapshot; UI never invents missing fields.
export function validateResearch(
  input: unknown,
): asserts input is ResearchCollection {
  const isRecord = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);
  const iso = (s: unknown): s is string =>
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s;
  const url = (s: unknown) => {
    try {
      return typeof s === "string" && new URL(s).protocol === "https:";
    } catch {
      return false;
    }
  };
  const nullableNumber = (v: unknown, max = 1e6) =>
    v === null ||
    (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max);
  const fail = (message: string): never => {
    throw Error(`Base de negociações inválida: ${message}`);
  };
  if (
    !isRecord(input) ||
    input.version !== 1 ||
    !iso(input.checkedAt) ||
    !iso(input.calendarVerifiedThrough) ||
    !Array.isArray(input.windows) ||
    !input.windows.length ||
    !Array.isArray(input.deals)
  )
    return fail("estrutura");
  const windowIds = new Set<string>();
  for (const w of input.windows) {
    if (
      !isRecord(w) ||
      typeof w.id !== "string" ||
      !w.id ||
      windowIds.has(w.id) ||
      typeof w.label !== "string" ||
      !iso(w.startsOn) ||
      !iso(w.endsOn) ||
      !iso(w.internationalStartsOn) ||
      w.startsOn > w.internationalStartsOn ||
      w.internationalStartsOn > w.endsOn ||
      !url(w.sourceUrl)
    )
      return fail("janela");
    windowIds.add(w.id);
  }
  const ids = new Set<string>();
  for (const d of input.deals) {
    if (
      !isRecord(d) ||
      typeof d.id !== "string" ||
      !d.id ||
      ids.has(d.id) ||
      typeof d.playerName !== "string" ||
      !d.playerName ||
      typeof d.buyer !== "string" ||
      !d.buyer ||
      !["permanent", "loan", "free", "unknown"].includes(String(d.kind)) ||
      !["reviewed", "pending", "conflict"].includes(String(d.review)) ||
      !["BR-A", "BR-U20", "abroad"].includes(String(d.destination)) ||
      !nullableNumber(d.age, 60) ||
      !nullableNumber(d.rightsPct, 100) ||
      d.rightsPct === 0 ||
      typeof d.windowConfirmed !== "boolean" ||
      (d.windowId !== null && !windowIds.has(String(d.windowId))) ||
      (d.announcedOn !== null && !iso(d.announcedOn)) ||
      (d.catalogPlayerId !== null && typeof d.catalogPlayerId !== "string") ||
      (d.position !== null &&
        !["GOL", "LD", "ZAG", "LE", "VOL", "MEI", "PD", "CA", "PE"].includes(
          String(d.position),
        )) ||
      (d.seller !== null && typeof d.seller !== "string") ||
      typeof d.notes !== "string" ||
      !isRecord(d.fee) ||
      !Array.isArray(d.evidence) ||
      !d.evidence.length
    )
      return fail(`registro ${d.id ?? ""}`);
    if (
      !["BRL", "USD", "EUR"].includes(String(d.fee.currency)) ||
      !["fixed", "headline", "accounting-total", "undisclosed"].includes(
        String(d.fee.basis),
      ) ||
      !nullableNumber(d.fee.amount) ||
      !nullableNumber(d.fee.brlMillions) ||
      !nullableNumber(d.fee.bonuses) ||
      (d.fee.currency === "BRL" && d.fee.amount !== d.fee.brlMillions) ||
      (d.fee.amount === null && d.fee.brlMillions !== null) ||
      (d.fee.basis === "undisclosed" &&
        (d.fee.amount !== null || d.fee.brlMillions !== null))
    )
      return fail(`valores de ${d.id}`);
    for (const e of d.evidence) {
      if (
        !isRecord(e) ||
        !url(e.url) ||
        typeof e.publisher !== "string" ||
        typeof e.note !== "string" ||
        !["official", "press"].includes(String(e.type)) ||
        !iso(e.checkedAt) ||
        e.checkedAt > input.checkedAt ||
        (e.publishedOn !== null &&
          (!iso(e.publishedOn) || e.publishedOn > e.checkedAt))
      )
        return fail(`fonte de ${d.id}`);
    }
    ids.add(d.id);
  }
}
