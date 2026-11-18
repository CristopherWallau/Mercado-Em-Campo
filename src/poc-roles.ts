import type { Position } from "./data.ts";

export const pocRoles = [
  { id: "st", label: "Centroavante", position: "CA" },
  { id: "cm1", label: "Meia", position: "MEI" },
  { id: "cm2", label: "Meia · segunda vaga", position: "MEI" },
  { id: "dm", label: "Volante", position: "VOL" },
  { id: "cb1", label: "Zagueiro", position: "ZAG" },
  { id: "cb2", label: "Zagueiro · segunda vaga", position: "ZAG" },
  { id: "rb", label: "Lateral-direito", position: "LD" },
  { id: "lb", label: "Lateral-esquerdo", position: "LE" },
  { id: "lw", label: "Ponta esquerda", position: "PE" },
  { id: "rw", label: "Ponta direita", position: "PD" },
  { id: "gk", label: "Goleiro", position: "GOL" },
] as const;
export type PocSlotId = (typeof pocRoles)[number]["id"];
export function pocRole(config: { slotId?: PocSlotId }) {
  return pocRoles.find((r) => r.id === (config.slotId ?? "st"))!;
}
export const pocPositionGuides: Record<
  Position,
  { focus: string; metrics: string; context: string }
> = {
  CA: {
    focus:
      "Defina se a função exige referência de área, ataque à profundidade ou participação na construção.",
    metrics:
      "Gols sem pênaltis e gols esperados (xG) por 90 minutos, finalizações na área, participação na construção e pressão.",
    context:
      "Separe pênaltis, minutos, qualidade das chances e nível dos adversários. Ser artilheiro em outra divisão não garante o mesmo rendimento.",
  },
  MEI: {
    focus:
      "Defina se procura um organizador, um meia de chegada ou um criador entre linhas.",
    metrics:
      "Chances criadas, assistências esperadas (xA) e passes progressivos por 90 minutos, perdas de posse e participação defensiva.",
    context:
      "Diferencie bola parada de criação em jogo corrido. Assistências dependem também da finalização dos companheiros.",
  },
  VOL: {
    focus:
      "Defina se precisa de proteção à defesa, saída de bola ou um meio-campista de maior mobilidade.",
    metrics:
      "Recuperações e interceptações por 90 minutos, duelos com volume e taxa de sucesso, passes progressivos e perdas sob pressão.",
    context:
      "Considere posse da equipe, altura do bloco e espaço defendido. Mais desarmes não significam automaticamente melhor proteção.",
  },
  ZAG: {
    focus:
      "Defina altura da linha defensiva, cobertura em campo aberto e exigência de construção com a bola.",
    metrics:
      "Duelos aéreos e no chão com volume e taxa de sucesso, interceptações, erros que geram finalização e passes progressivos.",
    context:
      "Considere o sistema defensivo, os minutos e os adversários. Gols sofridos são um resultado coletivo; acerto de passe depende do risco assumido.",
  },
  LD: {
    focus:
      "Defina se o lateral deve dar amplitude, entrar por dentro ou priorizar a cobertura defensiva.",
    metrics:
      "Duelos defensivos, progressões com bola, chances criadas, cruzamentos e perdas por 90 minutos.",
    context:
      "Considere o lado, o pé dominante e a cobertura do ponta. Um ala de linha de cinco pode exigir adaptação ao 4–3–3.",
  },
  LE: {
    focus:
      "Defina se o lateral deve dar amplitude, entrar por dentro ou priorizar a cobertura defensiva.",
    metrics:
      "Duelos defensivos, progressões com bola, chances criadas, cruzamentos e perdas por 90 minutos.",
    context:
      "Considere o lado, o pé dominante e a cobertura do ponta. Um ala de linha de cinco pode exigir adaptação ao 4–3–3.",
  },
  PE: {
    focus:
      "Defina se procura amplitude e drible, ataque ao espaço ou um ponta que finaliza por dentro.",
    metrics:
      "Dribles com volume e sucesso, conduções progressivas, xG sem pênaltis, xA e pressão por 90 minutos.",
    context:
      "Considere o lado, o pé dominante e a função com e sem bola. Compare qualidade das chances e minutos, além de gols e assistências.",
  },
  PD: {
    focus:
      "Defina se procura amplitude e drible, ataque ao espaço ou um ponta que finaliza por dentro.",
    metrics:
      "Dribles com volume e sucesso, conduções progressivas, xG sem pênaltis, xA e pressão por 90 minutos.",
    context:
      "Considere o lado, o pé dominante e a função com e sem bola. Compare qualidade das chances e minutos, além de gols e assistências.",
  },
  GOL: {
    focus:
      "Defina se precisa de defesa da meta, controle da área e/ou um goleiro que participe da saída de bola.",
    metrics:
      "Gols evitados em relação ao pós-chute esperado, defesas, ações em cruzamentos e acerto de passe por distância.",
    context:
      "Considere volume e dificuldade dos chutes, minutos e estilo da equipe. Jogos sem sofrer gols não medem isoladamente a qualidade do goleiro.",
  },
};
