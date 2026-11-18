import { todayInBrazil } from "./valuation.ts";
export type PocAvailability = {
  status: "unknown" | "hypothesis" | "negotiating" | "unavailable";
  checkedOn: string | null;
  source: string;
  note: string;
};
export const availabilityLabels = {
  unknown: "Pendente de análise",
  hypothesis: "Negociável por hipótese do cenário",
  negotiating: "Suspenso — negociação noticiada",
  unavailable: "Indisponível para este estudo",
};
export const MAX_AVAILABILITY_AGE = 30;
export function initialAvailability(id: string): PocAvailability {
  if (id === "gremio-carlos-vinicius")
    return {
      status: "negotiating",
      checkedOn: "2026-11-17",
      source:
        "https://ge.globo.com/futebol/times/vasco/noticia/2026/10/28/vasco-negocia-a-contratacao-de-carlos-vinicius-do-gremio-para-2027.ghtml",
      note: "Há notícias de negociação com o Vasco para 2027 e versões divergentes sobre acerto. Suspenso por prudência neste estudo até revisão; não é confirmação oficial de transferência.",
    };
  return { status: "unknown", checkedOn: null, source: "", note: "" };
}
// A draft may contain an unfinished URL while the analyst types; strict validation is separate.
export const availabilityFor = (
  input: PocAvailability | undefined,
  id: string,
) => input ?? initialAvailability(id);
const date = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export function parseAvailability(input: unknown, id: string): PocAvailability {
  if (input === undefined) return initialAvailability(id);
  if (!input || typeof input !== "object")
    throw Error("Disponibilidade inválida.");
  const a = input as PocAvailability;
  if (
    !Object.hasOwn(availabilityLabels, a.status) ||
    (a.checkedOn !== null && !date(a.checkedOn)) ||
    typeof a.note !== "string" ||
    a.note.length > 2000 ||
    typeof a.source !== "string" ||
    a.source.length > 2000
  )
    throw Error("Disponibilidade inválida.");
  if (a.source) {
    try {
      if (!["http:", "https:"].includes(new URL(a.source).protocol))
        throw Error();
    } catch {
      throw Error("Fonte da disponibilidade inválida.");
    }
  }
  return {
    status: a.status,
    checkedOn: a.checkedOn,
    source: a.source,
    note: a.note,
  };
}
export function availabilityDecision(
  input: PocAvailability,
  owned: boolean,
  on = todayInBrazil(),
) {
  if (owned)
    return {
      blocked: false,
      pending: [] as string[],
      reason: null,
      label: "Elenco próprio",
    };
  const pending: string[] = [];
  if (input.status === "unknown")
    pending.push("Revise a disponibilidade ou registre uma hipótese explícita");
  else {
    if (!input.checkedOn)
      pending.push("Informe a data da análise de disponibilidade");
    else if (input.checkedOn > on)
      pending.push("A análise de disponibilidade tem data futura");
    else if (
      (Date.parse(on) - Date.parse(input.checkedOn)) / 86400000 >
      MAX_AVAILABILITY_AGE
    )
      pending.push(
        `Disponibilidade precisa de revisão após ${MAX_AVAILABILITY_AGE} dias`,
      );
    if (!input.note.trim())
      pending.push("Explique a disponibilidade considerada no estudo");
    if (["negotiating", "unavailable"].includes(input.status) && !input.source)
      pending.push("Registre a fonte do bloqueio de disponibilidade");
  }
  const reason =
    input.status === "negotiating"
      ? "Suspenso no estudo: negociação com outro clube noticiada"
      : input.status === "unavailable"
        ? "Indisponível para contratação neste estudo"
        : pending.length
          ? "Disponibilidade não verificada para este estudo"
          : null;
  return {
    blocked: reason !== null,
    pending,
    reason,
    label: availabilityLabels[input.status],
  };
}
