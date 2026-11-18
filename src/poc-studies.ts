import type { PocSlotId } from "./poc-roles.ts";

export const pocStudies = [
  {
    id: "attack",
    label: "Centroavante · Alerrandro",
    slotId: "st",
    targetId: "inter-alerrandro",
    intent:
      "Comparar manter Alerrandro, usar Sanabria ou contratar um dos três alvos definidos pela equipe.",
    candidateIds: [
      "inter-sanabria",
      "rivadavia-alex-arce",
      "corinthians-pedro-raul",
      "inter-alerrandro",
      "crb-mikael",
    ],
    referenceOnly: false,
    retiring: false,
  },
  {
    id: "midfield",
    label: "Meio · reserva de Thiago Maia",
    slotId: "dm",
    targetId: "inter-thiago-maia",
    intent:
      "Buscar uma reserva para Thiago Maia: comparar Bruno Henrique com Eric Ramires, Crystopher e Almendra. Thiago Maia é a referência do titular, não sua própria reserva.",
    candidateIds: [
      "bragantino-eric-ramires",
      "inter-bruno-henrique",
      "crb-crystopher",
      "inter-thiago-maia",
      "cerro-agustin-almendra",
    ],
    referenceOnly: true,
    retiring: false,
  },
  {
    id: "defense",
    label: "Zaga · sucessão de Mercado",
    slotId: "cb2",
    targetId: "inter-gabriel-mercado",
    intent:
      "Comparar os cinco nomes indicados para suceder Mercado. Sua aposentadoria é uma premissa da equipe para este cenário; Mercado não concorre à permanência. Maripán já pertence ao Inter.",
    candidateIds: [
      "juventude-messias",
      "cuiaba-joao-basso",
      "inter-maripan",
      "atletico-lyanco",
      "cruzeiro-joao-marcelo",
    ],
    referenceOnly: false,
    retiring: true,
  },
] as const satisfies readonly {
  id: string;
  label: string;
  slotId: PocSlotId;
  targetId: string;
  intent: string;
  candidateIds: readonly string[];
  referenceOnly: boolean;
  retiring: boolean;
}[];
export type PocStudyId = (typeof pocStudies)[number]["id"];
export const pocStudy = (c: { studyId?: PocStudyId }) =>
  pocStudies.find((s) => s.id === c.studyId);
