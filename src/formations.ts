import { slots as defaultSlots } from "./data.ts";
import type { Player, Position } from "./data.ts";
export type Formation = "4-3-3" | "4-5-1" | "4-2-3-1" | "4-4-2";
export type Slot = {
  id: string;
  position: Position;
  x: number;
  y: number;
  playerId: string;
};
export const formations: Formation[] = ["4-3-3", "4-5-1", "4-2-3-1", "4-4-2"];
const layouts: Record<
  Formation,
  Record<string, [number, number, Position?]>
> = {
  "4-3-3": {
    lw: [20, 24],
    st: [50, 18],
    rw: [80, 24],
    cm1: [27, 48],
    cm2: [73, 48],
    dm: [50, 63],
  },
  "4-5-1": {
    lw: [14, 43],
    st: [50, 18],
    rw: [86, 43],
    cm1: [32, 58],
    cm2: [50, 40],
    dm: [68, 58],
  },
  "4-2-3-1": {
    lw: [19, 37],
    st: [50, 18],
    rw: [81, 37],
    cm1: [33, 60, "VOL"],
    cm2: [50, 39, "MEI"],
    dm: [67, 60],
  },
  "4-4-2": {
    lw: [15, 48],
    st: [36, 21],
    rw: [85, 48],
    cm1: [38, 55],
    cm2: [64, 21, "CA"],
    dm: [62, 55],
  },
};
export const getSlots = (formation: Formation): Slot[] =>
  defaultSlots.map((slot) => {
    const point = layouts[formation][slot.id];
    return {
      ...slot,
      x: point?.[0] ?? slot.x,
      y: point?.[1] ?? slot.y,
      position: point?.[2] ?? slot.position,
    };
  });
export const compatible = (player: Pick<Player, "position">, slot: Slot) =>
  player.position === slot.position ||
  (["VOL", "MEI"].includes(player.position) &&
    ["VOL", "MEI"].includes(slot.position));
