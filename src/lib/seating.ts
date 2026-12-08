import { z } from "zod";

export const MAX_TABLE_CAPACITY = 50;

// Tables guests sit at. "tall" is a long table turned upright.
export const TABLE_SHAPES = ["round", "square", "rect", "tall"] as const;
/** Not a table: a labelled part of the room (stage, dance floor, buffet, entrance). No seats. */
export const ZONE = "zone";
export const ZONE_PRESETS = ["stage", "dance", "buffet", "entrance"] as const;
export type TableShape = (typeof TABLE_SHAPES)[number] | typeof ZONE;
export const readShape = (value: unknown): TableShape => ([...TABLE_SHAPES, ZONE].includes(value as TableShape) ? (value as TableShape) : "round");

export const tableSchema = z
  .object({
    name: z.string().trim().min(1, "required").max(60, "tooLong"),
    capacity: z.coerce.number().int("invalid").min(0, "invalid").max(MAX_TABLE_CAPACITY, "invalid"),
    shape: z.enum([...TABLE_SHAPES, ZONE]).default("round"),
  })
  .refine((v) => v.shape === ZONE || v.capacity >= 1, { path: ["capacity"], message: "invalid" })
  .transform((v) => (v.shape === ZONE ? { ...v, capacity: 0 } : v));

/** "10 tables of 8": the whole room in one step. */
export const bulkTablesSchema = z.object({
  count: z.coerce.number().int("invalid").min(1, "invalid").max(40, "invalid"),
  capacity: z.coerce.number().int("invalid").min(1, "invalid").max(MAX_TABLE_CAPACITY, "invalid"),
  shape: z.enum(TABLE_SHAPES).default("round"),
});

// The floor plan is FLOOR.width units wide and as tall as its tables need (see floorHeight); the screen scales
// or scrolls it. Tables snap to a 10-unit grid.
export const FLOOR = { width: 880, height: 600, maxHeight: 4000, grid: 10, perRow: 4, rowHeight: 190 } as const;
const SEAT_GAP = 12; // how far seat dots sit outside the table edge
type Size = { width: number; height: number };

/** A table's size on the floor: it grows with its seats. */
export function tableSize(capacity: number, shape: TableShape): Size {
  if (shape === ZONE) return { width: 180, height: 80 };
  if (shape === "rect" || shape === "tall") {
    const long = Math.min(300, Math.max(120, 50 + capacity * 13));
    return shape === "rect" ? { width: long, height: 70 } : { width: 70, height: long };
  }
  const d = shape === "square" ? Math.min(150, Math.max(90, 70 + capacity * 5)) : Math.min(170, Math.max(92, 84 + capacity * 4));
  return { width: d, height: d };
}

/** Where the i-th table goes until the host drags it: rows of four, as many rows as needed. */
export const autoPosition = (index: number): { x: number; y: number } => ({ x: 30 + (index % FLOOR.perRow) * 200, y: 30 + Math.floor(index / FLOOR.perRow) * FLOOR.rowHeight });

/** The floor is tall enough for every table, with a spare row below to drag into. */
export function floorHeight(tables: readonly { y: number; capacity: number; shape: TableShape }[]): number {
  const lowest = Math.max(0, ...tables.map((tb) => tb.y + tableSize(tb.capacity, tb.shape).height));
  return Math.min(FLOOR.maxHeight, Math.max(FLOOR.height, Math.ceil((lowest + FLOOR.rowHeight) / FLOOR.grid) * FLOOR.grid));
}

/** Keeps a table (and its seats) on the floor, on the grid. */
export function clampToFloor(x: number, y: number, size: Size, height: number = FLOOR.height): { x: number; y: number } {
  const snap = (v: number, max: number) => Math.round(Math.min(Math.max(v, SEAT_GAP + 8), max - SEAT_GAP - 8) / FLOOR.grid) * FLOOR.grid;
  return { x: snap(x, FLOOR.width - size.width), y: snap(y, height - size.height) };
}

export const positionSchema = z.object({
  x: z.number().int().min(0).max(FLOOR.width),
  y: z.number().int().min(0).max(FLOOR.maxHeight),
});

/** Seat centres relative to the table's top-left: around a round table, along the sides of the others. */
export function seatDots(capacity: number, shape: TableShape): { x: number; y: number }[] {
  if (shape === ZONE) return [];
  const { width, height } = tableSize(capacity, shape);
  if (shape === "round") {
    const r = width / 2 + SEAT_GAP;
    return Array.from({ length: capacity }, (_, i) => {
      const a = (i / capacity) * 2 * Math.PI - Math.PI / 2; // seat 1 at the top, clockwise
      return { x: Math.round(width / 2 + r * Math.cos(a)), y: Math.round(height / 2 + r * Math.sin(a)) };
    });
  }
  // Sides in clockwise order; long tables seat along their two long sides only.
  const sides = shape === "rect" ? (["top", "bottom"] as const) : shape === "tall" ? (["right", "left"] as const) : (["top", "right", "bottom", "left"] as const);
  const dots: { x: number; y: number }[] = [];
  sides.forEach((side, s) => {
    const count = Math.floor(capacity / sides.length) + (s < capacity % sides.length ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const f = (k + 0.5) / count;
      if (side === "top") dots.push({ x: Math.round(f * width), y: -SEAT_GAP });
      else if (side === "bottom") dots.push({ x: Math.round((1 - f) * width), y: height + SEAT_GAP });
      else if (side === "right") dots.push({ x: width + SEAT_GAP, y: Math.round(f * height) });
      else dots.push({ x: -SEAT_GAP, y: Math.round((1 - f) * height) });
    }
  });
  return dots;
}

/** The lowest `count` seat numbers (1-based) not in `taken`, or null when the table can't fit them. */
export function freeSeats(capacity: number, taken: readonly number[], count: number): number[] | null {
  const used = new Set(taken);
  const free: number[] = [];
  for (let n = 1; n <= capacity && free.length < count; n++) if (!used.has(n)) free.push(n);
  return free.length === count ? free : null;
}

/** "Table 1", "Table 2"… the next unused number, so a quick add needs no typing. */
export function nextTableName(names: readonly string[], prefix: string): string {
  const nums = names.map((n) => (n.startsWith(prefix + " ") ? Number(n.slice(prefix.length + 1)) : NaN)).filter(Number.isInteger);
  return `${prefix} ${Math.max(0, ...nums) + 1}`;
}

type PlanTable = { id: string; capacity: number; taken: readonly number[] };
export type SeatPlan = { tableId: string; number: number; guestId: string }[];

/**
 * Seats waiting households automatically. Biggest households first, each at the first table that fits all of
 * them, so families stay together; a household that fits nowhere whole is split over the freest tables.
 * Guests left over when the room is full stay unseated.
 */
export function planSeating(tables: readonly PlanTable[], households: readonly (readonly string[])[]): SeatPlan {
  const free = tables.map((tb) => ({ id: tb.id, numbers: freeSeats(tb.capacity, tb.taken, tb.capacity - new Set(tb.taken).size) ?? [] }));
  const plan: SeatPlan = [];
  const seat = (table: (typeof free)[number], guestId: string) => plan.push({ tableId: table.id, number: table.numbers.shift()!, guestId });
  const split: string[] = [];
  for (const members of [...households].sort((a, b) => b.length - a.length)) {
    const table = free.find((tb) => tb.numbers.length >= members.length);
    if (table) for (const guestId of members) seat(table, guestId);
    else split.push(...members);
  }
  for (const guestId of split) {
    const table = free.reduce((best, tb) => (tb.numbers.length > best.numbers.length ? tb : best), free[0]);
    if (!table?.numbers.length) break;
    seat(table, guestId);
  }
  return plan;
}
