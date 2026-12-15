"use client";

import { Pager, usePaged } from "@/components/pager";
import { toast } from "@/components/toast";
import { ask } from "@/components/confirm";
import { Eraser, GripVertical, Pencil, Plus, Search, Trash2, Users, Wand2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Select, useErrorText } from "@/components/form";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";
import { clampToFloor, FLOOR, floorHeight, MAX_TABLE_CAPACITY, nextTableName, readShape, seatDots, TABLE_SHAPES, tableSize, ZONE, ZONE_PRESETS, type TableShape } from "@/lib/seating";
import { cn } from "@/lib/utils";
import { autoSeat, clearSeats, createTable, createTables, deleteTable, moveTable, seatGuests, unseatGuest, updateTable } from "./actions";

export type BoardGuest = {
  id: string;
  name: string;
  isChild: boolean;
  removed: boolean;
  household: string;
  householdId: string;
  status: "PENDING" | "ATTENDING" | "DECLINED" | "MAYBE";
};
export type BoardTable = { id: string; name: string; capacity: number; shape: TableShape; x: number; y: number; seats: { id: string; guest: BoardGuest }[] };

type Props = { eventId: string; functionId: string; tables: BoardTable[]; unseated: BoardGuest[]; /** Set when nobody is invited to this function yet: where to add guests. */ guestsHref?: string; canEdit: boolean };
type Point = { x: number; y: number };
/** Guests being dragged: who, the label on the floating chip, where the pointer is and the table under it. */
type GuestDrag = { ids: string[]; label: string; x: number; y: number; over: string | null };
/** Starts dragging guests from a row. Mouse: anywhere on the row. Touch: only the grip, so the page still scrolls. */
type BeginDrag = (e: ReactPointerEvent, ids: string[], label: string) => void;
/** Tap-to-seat: guests tapped in the list, waiting for a table to be tapped. */
type Picked = { ids: string[]; label: string };
type Pick = (e: ReactMouseEvent, ids: string[], label: string) => void;

const tableUnder = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-table-id]")?.dataset.tableId ?? null;

export function SeatingBoard({ eventId, functionId, tables, unseated, guestsHref, canEdit }: Props) {
  const t = useTranslations("seating");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drag, setDrag] = useState<GuestDrag | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [notice, setNotice] = useState<string>();
  const run = (action: () => Promise<Result>, onOk?: () => void) =>
    startTransition(async () => {
      setError(undefined);
      setNotice(undefined);
      const res = await action();
      if (res.ok) onOk?.();
      else setError(errorText(res.fieldErrors?.capacity ?? res.error));
    });
  const free = (tb: BoardTable) => tb.capacity - tb.seats.length;
  const selected = tables.find((tb) => tb.id === selectedId) ?? null;
  const seatTables = tables.filter((tb) => tb.shape !== ZONE); // room areas (stage, dance floor…) have no seats
  const anySeated = seatTables.some((tb) => tb.seats.length > 0);
  const seat = (tableId: string, ids: string[]) => run(() => seatGuests(eventId, tableId, ids), () => setPicked(null));
  // Tapping a guest (or a household's header) picks them; tapping again lets go.
  const pick: Pick = (e, ids, label) => {
    if (!canEdit || (e.target as Element).closest("select,button,a,input")) return;
    setPicked((p) => (p && p.ids.join() === ids.join() ? null : { ids, label }));
  };

  // Households stay together in the waiting list: that's how hosts think about seating.
  const households = [...Map.groupBy(unseated, (g) => g.householdId).values()];
  // A long waiting list: search it by name and page through it, a household at a time.
  const [find, setFind] = useState("");
  const needle = find.trim().toLowerCase();
  const matching = needle ? households.filter((members) => members.some((g) => `${g.name} ${g.household}`.toLowerCase().includes(needle))) : households;
  const waiting = usePaged(matching, 25);

  const beginDrag: BeginDrag = (e, ids, label) => {
    const target = e.target as Element;
    if (!canEdit || e.button !== 0 || target.closest("select,button,a,input")) return;
    if (e.pointerType !== "mouse" && !target.closest("[data-grip]")) return;
    const start = { x: e.clientX, y: e.clientY };
    let active = false;
    const move = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return; // a click, not a drag
      active = true;
      setDrag({ ids, label, x: ev.clientX, y: ev.clientY, over: tableUnder(ev.clientX, ev.clientY) });
    };
    const end = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setDrag(null);
      const tableId = active && ev.type === "pointerup" ? tableUnder(ev.clientX, ev.clientY) : null;
      if (tableId) seat(tableId, ids);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  // The same job without dragging (keyboard, screen readers, small phones).
  const seatPicker = (guestIds: string[], label: string) => (
    <Select
      aria-label={label}
      value=""
      disabled={pending || seatTables.length === 0}
      onChange={(e) => e.target.value && seat(e.target.value, guestIds)}
      className="h-9 w-auto max-w-36 shrink-0 text-base"
    >
      <option value="">{t("seatAt")}</option>
      {seatTables.map((tb) => (
        <option key={tb.id} value={tb.id} disabled={free(tb) < guestIds.length}>
          {t("tableOption", { name: tb.name, free: free(tb) })}
        </option>
      ))}
    </Select>
  );

  return (
    <div className={cn("grid min-w-0 gap-6", drag && "cursor-grabbing select-none")}>
      {error && (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-xl bg-success/10 px-4 py-2.5 text-base text-success">
          {notice}
        </p>
      )}

      {canEdit && seatTables.length === 0 && <QuickSetup pending={pending} onCreate={(v) => run(() => createTables(eventId, functionId, v, t("tablePrefix")), () => toast(t("tablesCreated")))} />}
      {canEdit && seatTables.length > 0 && (
        <div className="grid gap-3 rounded-2xl border bg-card p-4">
          <AddTable names={tables.map((tb) => tb.name)} pending={pending} onAdd={(v) => run(() => createTable(eventId, functionId, v))} />
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <Button
              disabled={pending || unseated.length === 0}
              onClick={() =>
                startTransition(async () => {
                  setError(undefined);
                  const res = await autoSeat(eventId, functionId);
                  if (!res.ok) return setError(errorText(res.error));
                  setNotice(t("autoDone", { seated: res.data.seated }) + (res.data.left ? ` ${t("autoLeft", { left: res.data.left })}` : ""));
                })
              }
            >
              <Wand2 aria-hidden /> {t("autoSeat")}
            </Button>
            {anySeated && (
              <Button variant="ghost" disabled={pending} onClick={async () => (await ask(t("confirmClear"), t("clearSeats"))) && run(() => clearSeats(eventId, functionId))}>
                <Eraser aria-hidden /> {t("clearSeats")}
              </Button>
            )}
            <span className="ml-auto text-base text-muted-foreground">{t("addArea")}</span>
            {ZONE_PRESETS.map((zone) => (
              <Button key={zone} variant="outline" size="sm" disabled={pending} onClick={() => run(() => createTable(eventId, functionId, { name: t(`zones.${zone}`), capacity: 0, shape: ZONE }))}>
                <Plus aria-hidden /> {t(`zones.${zone}`)}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 *:min-w-0 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="floor-title" className="grid content-start gap-3 *:min-w-0">
          <h3 id="floor-title" className="font-semibold">
            {t("floorTitle")}
          </h3>
          {picked && (
            <p role="status" className="flex items-center justify-between gap-3 rounded-xl bg-primary px-4 py-2 text-base text-primary-foreground">
              {t("tapHint", { name: picked.label })}
              <button type="button" onClick={() => setPicked(null)} className="shrink-0 underline underline-offset-4">
                {t("cancel")}
              </button>
            </p>
          )}
          <FloorPlan
            tables={tables}
            canEdit={canEdit}
            selectedId={selected?.id ?? null}
            drag={drag}
            picked={picked}
            onSelect={(id) => (picked && tables.find((tb) => tb.id === id)?.shape !== ZONE ? seat(id, picked.ids) : setSelectedId(id))}
            onMove={(id, point) => run(() => moveTable(eventId, id, point))}
          />
          <p className="text-base text-muted-foreground">{tables.length === 0 ? t("noTables") : canEdit ? t("floorHint") : t("floorHintView")}</p>
          {selected && (
            <ul>
              <TableCard
                key={selected.id}
                table={selected}
                canEdit={canEdit}
                pending={pending}
                beginDrag={beginDrag}
                onSave={(v, done) => run(() => updateTable(eventId, selected.id, v), () => (done(), toast(t("tableSaved"))))}
                onDelete={async () => (await ask(t("confirmDelete", { name: selected.name }), t("confirmDeleteYes"), true)) && run(() => deleteTable(eventId, selected.id), () => toast(t("tableDeleted")))}
                onUnseat={(seatId) => run(() => unseatGuest(eventId, seatId))}
              />
            </ul>
          )}
        </section>

        <section aria-labelledby="waiting-title" className="grid content-start gap-3 *:min-w-0">
          <h3 id="waiting-title" className="font-semibold">
            {t("waitingTitle", { count: unseated.length })}
          </h3>
          {unseated.length === 0 ? (
            <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed p-6 text-center text-base text-muted-foreground">
              {guestsHref ? t("noGuests") : t("allSeated")}
              {guestsHref && (
                <Link href={guestsHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
                  {t("addGuests")}
                </Link>
              )}
            </div>
          ) : (
            <>
            {households.length > 8 && (
              <label className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("findGuest")} aria-label={t("findGuest")} className="h-10 pl-9" />
              </label>
            )}
            {matching.length === 0 && <p className="text-base text-muted-foreground">{t("noMatches")}</p>}
            <ul className="grid gap-2 *:min-w-0 lg:max-h-[44rem] lg:overflow-y-auto lg:pr-1">
              {waiting.rows.map((members) => (
                <HouseholdCard key={members[0].householdId} members={members} canEdit={canEdit} seatPicker={seatPicker} beginDrag={beginDrag} pick={pick} picked={picked} />
              ))}
            </ul>
            <Pager {...waiting} labels={{ range: (from, to, total) => t("pager.range", { from, to, total }), prev: t("pager.prev"), next: t("pager.next") }} />
            </>
          )}
        </section>
      </div>

      {drag && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 translate-x-3 translate-y-3 rounded-full bg-primary px-3 py-1.5 text-base font-medium whitespace-nowrap text-primary-foreground shadow-lg"
          style={{ left: drag.x, top: drag.y }}
        >
          {drag.label}
        </div>
      )}
    </div>
  );
}

/** The room: tables sit where the host dragged them, and are where guests get dropped. */
function FloorPlan({
  tables,
  canEdit,
  selectedId,
  drag,
  picked,
  onSelect,
  onMove,
}: {
  tables: BoardTable[];
  canEdit: boolean;
  selectedId: string | null;
  drag: GuestDrag | null;
  picked: Picked | null;
  onSelect: (id: string) => void;
  onMove: (id: string, point: Point) => void;
}) {
  const t = useTranslations("seating");
  const wrap = useRef<HTMLDivElement>(null);
  // The floor is FLOOR.width units wide: shrunk to fit the column, but never so small that tables can't be read
  // (below that the plan scrolls sideways instead).
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setScale(Math.max(0.62, Math.min(1, el.clientWidth / FLOOR.width)));
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Where tables are right now: a dragged table shows its new spot at once, before the server has saved it.
  const [moved, setMoved] = useState<Record<string, Point>>({});
  const dragging = useRef<{ id: string; start: Point; origin: Point; moved: boolean } | null>(null);
  const at = (tb: BoardTable) => moved[tb.id] ?? { x: tb.x, y: tb.y };

  // As tall as the tables need, plus a spare row to drag into.
  const height = floorHeight(tables.map((tb) => ({ ...tb, ...at(tb) })));

  const place = (tb: BoardTable, x: number, y: number) => {
    const point = clampToFloor(x, y, tableSize(tb.capacity, tb.shape), height);
    setMoved((m) => ({ ...m, [tb.id]: point }));
    return point;
  };

  const down = (e: ReactPointerEvent<HTMLButtonElement>, tb: BoardTable) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = { id: tb.id, start: { x: e.clientX, y: e.clientY }, origin: at(tb), moved: false };
  };
  const move = (e: ReactPointerEvent, tb: BoardTable) => {
    const d = dragging.current;
    if (!d || d.id !== tb.id || !canEdit) return;
    const dx = e.clientX - d.start.x;
    const dy = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    place(tb, d.origin.x + dx / scale, d.origin.y + dy / scale);
  };
  const up = (tb: BoardTable) => {
    const d = dragging.current;
    dragging.current = null;
    if (!d || d.id !== tb.id) return;
    if (d.moved) onMove(tb.id, at(tb));
    else onSelect(tb.id);
  };
  // Arrow keys move the focused table (Shift: bigger steps), for hosts who can't drag.
  const key = (e: KeyboardEvent, tb: BoardTable) => {
    const step = e.shiftKey ? 50 : FLOOR.grid;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!delta || !canEdit) return;
    e.preventDefault();
    const { x, y } = at(tb);
    onMove(tb.id, place(tb, x + delta[0], y + delta[1]));
  };

  return (
    <div ref={wrap} className="overflow-auto rounded-2xl border bg-card">
      <div style={{ width: FLOOR.width * scale, height: height * scale }}>
        <div
          className="relative origin-top-left bg-[radial-gradient(circle,var(--border)_1.5px,transparent_1.5px)] bg-[size:20px_20px]"
          style={{ width: FLOOR.width, height, transform: `scale(${scale})` }}
        >
          {tables.map((tb) => {
            const { x, y } = at(tb);
            const size = tableSize(tb.capacity, tb.shape);
            const used = tb.seats.length;
            const zone = tb.shape === ZONE;
            const over = drag?.over === tb.id;
            const moving = drag ?? picked; // guests on their way to a table, by drag or by tap
            const fits = moving ? tb.capacity - used >= moving.ids.length : true;
            return (
              <button
                key={tb.id}
                type="button"
                data-table-id={zone ? undefined : tb.id}
                aria-label={zone ? tb.name : t("tableLabel", { name: tb.name, used, capacity: tb.capacity })}
                aria-pressed={selectedId === tb.id}
                onPointerDown={(e) => down(e, tb)}
                onPointerMove={(e) => move(e, tb)}
                onPointerUp={() => up(tb)}
                onPointerCancel={() => (dragging.current = null)}
                onClick={(e) => e.detail === 0 && onSelect(tb.id)} // keyboard "click"; pointer taps are handled on pointer up
                onKeyDown={(e) => key(e, tb)}
                style={{ left: x, top: y, width: size.width, height: size.height }}
                className={cn(
                  "absolute grid touch-none place-content-center justify-items-center border-2 bg-background text-center shadow-sm outline-none select-none transition-[box-shadow,scale] focus-visible:ring-4 focus-visible:ring-ring/50",
                  tb.shape === "round" ? "rounded-full" : "rounded-xl",
                  canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                  zone ? "border-dashed border-muted-foreground/40 bg-muted/60" : used >= tb.capacity ? "border-success" : "border-brass/60",
                  selectedId === tb.id && "ring-4 ring-primary/25",
                  over && (fits ? "scale-105 ring-4 ring-brass" : "ring-4 ring-destructive/60"),
                  picked && !zone && fits && "ring-4 ring-brass/50", // tables that can take the picked guests
                )}
              >
                {seatDots(tb.capacity, tb.shape).map((dot, i) => (
                  <span
                    key={i}
                    aria-hidden
                    title={tb.seats[i]?.guest.name}
                    className={cn(
                      "absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border text-xs leading-none font-semibold",
                      i < used ? "size-[18px] border-primary bg-primary text-primary-foreground" : "size-3 border-brass/70 bg-card",
                    )}
                    style={{ left: dot.x - 2, top: dot.y - 2 }} // -2: the table's own border offsets absolute children
                  >
                    {/* The guest's initial, so the plan shows who sits where. */}
                    {tb.seats[i] && [...tb.seats[i].guest.name][0]}
                  </span>
                ))}
                <span className={cn("px-2 font-heading leading-tight font-semibold", tb.shape === "tall" ? "text-base break-words" : "truncate text-xl")} style={{ maxWidth: size.width - 8 }}>
                  {tb.name}
                </span>
                {!zone && (
                  <span className={cn("text-base lining-nums", used >= tb.capacity ? "font-medium text-success" : "text-muted-foreground")}>
                    {used}/{tb.capacity}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const Grip = () => (
  <span data-grip aria-hidden className="-ml-1 grid size-7 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground/60">
    <GripVertical className="size-4" />
  </span>
);

function HouseholdCard({
  members,
  canEdit,
  seatPicker,
  beginDrag,
  pick,
  picked,
}: {
  members: BoardGuest[];
  canEdit: boolean;
  seatPicker: (ids: string[], label: string) => ReactNode;
  beginDrag: BeginDrag;
  pick: Pick;
  picked: Picked | null;
}) {
  const t = useTranslations("seating");
  const [split, setSplit] = useState(false);
  const household = members[0].household;
  const together = members.length > 1 && !split;
  const allIds = members.map((g) => g.id);
  const allLabel = members.length > 1 ? `${household} · ${members.length}` : members[0].name;
  const isPicked = (ids: string[]) => picked?.ids.join() === ids.join();
  return (
    <li className={cn("grid gap-2 rounded-2xl border bg-card p-3 *:min-w-0", isPicked(allIds) && "border-primary ring-2 ring-primary/25")}>
      {/* Dragging the header takes the whole household; dragging a name takes one person. */}
      <div
        className={cn("flex items-center justify-between gap-2", canEdit && "cursor-grab")}
        onPointerDown={(e) => beginDrag(e, allIds, allLabel)}
        onClick={(e) => pick(e, allIds, allLabel)}
      >
        <p className="flex min-w-0 items-center gap-1.5 text-base font-medium">
          {canEdit ? <Grip /> : <Users aria-hidden className="size-4 shrink-0 text-brass" />}
          <span className="truncate">{household}</span>
          {members.length > 1 && <span className="shrink-0 whitespace-nowrap text-muted-foreground lining-nums">· {members.length}</span>}
        </p>
        {canEdit && together && seatPicker(members.map((g) => g.id), t("seatHousehold", { name: household }))}
      </div>
      <ul className="grid gap-1">
        {members.map((g) => (
          <li
            key={g.id}
            className={cn("flex min-h-9 items-center justify-between gap-2 rounded-lg text-base", canEdit && "cursor-grab", members.length > 1 && isPicked([g.id]) && "bg-primary/10")}
            onPointerDown={(e) => beginDrag(e, [g.id], g.name)}
            onClick={(e) => pick(e, [g.id], g.name)}
          >
            <span className="flex min-w-0 items-center">
              {canEdit && <Grip />}
              <GuestName guest={g} />
            </span>
            {canEdit && !together && seatPicker([g.id], t("seatGuest", { name: g.name }))}
          </li>
        ))}
      </ul>
      {canEdit && members.length > 1 && (
        <button type="button" onClick={() => setSplit(!split)} className="justify-self-start text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          {split ? t("seatTogether") : t("seatSeparately")}
        </button>
      )}
    </li>
  );
}

function GuestName({ guest }: { guest: BoardGuest }) {
  const t = useTranslations("seating");
  const note = guest.removed ? t("removed") : guest.status === "DECLINED" ? t("declined") : guest.status !== "ATTENDING" ? t("awaiting") : null;
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      <span className={cn("truncate", guest.removed && "line-through")}>{guest.name}</span>
      {guest.isChild && <span className="shrink-0 text-muted-foreground">· {t("child")}</span>}
      {note && <span className={cn("shrink-0 text-sm whitespace-nowrap", guest.status === "DECLINED" || guest.removed ? "text-destructive" : "text-muted-foreground")}>{note}</span>}
    </span>
  );
}

type TableValues = { name: string; capacity: number; shape: TableShape };

function TableFields({ defaults, idPrefix }: { defaults: TableValues; idPrefix: string }) {
  const t = useTranslations("seating");
  // A room area only has a name.
  if (defaults.shape === ZONE) {
    return (
      <div className="grid min-w-0 flex-1 gap-1.5">
        <Label htmlFor={`${idPrefix}-name`}>{t("areaName")}</Label>
        <Input id={`${idPrefix}-name`} name="name" defaultValue={defaults.name} required maxLength={60} />
        <input type="hidden" name="capacity" value="0" />
        <input type="hidden" name="shape" value={ZONE} />
      </div>
    );
  }
  return (
    <>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <Label htmlFor={`${idPrefix}-name`}>{t("tableName")}</Label>
        <Input id={`${idPrefix}-name`} name="name" defaultValue={defaults.name} required maxLength={60} />
      </div>
      <div className="grid w-20 gap-1.5">
        <Label htmlFor={`${idPrefix}-capacity`}>{t("capacity")}</Label>
        <Input id={`${idPrefix}-capacity`} name="capacity" type="number" inputMode="numeric" min={1} max={MAX_TABLE_CAPACITY} defaultValue={defaults.capacity} required />
      </div>
      <div className="grid w-28 gap-1.5">
        <Label htmlFor={`${idPrefix}-shape`}>{t("shape")}</Label>
        <Select id={`${idPrefix}-shape`} name="shape" defaultValue={defaults.shape} className="h-8 py-0 md:text-base">
          {TABLE_SHAPES.map((shape) => (
            <option key={shape} value={shape}>
              {t(`shapes.${shape}`)}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}

const readForm = (form: HTMLFormElement): TableValues => {
  const data = new FormData(form);
  return { name: String(data.get("name") ?? ""), capacity: Number(data.get("capacity")), shape: readShape(data.get("shape")) };
};

function AddTable({ names, pending, onAdd }: { names: string[]; pending: boolean; onAdd: (v: TableValues) => void }) {
  const t = useTranslations("seating");
  return (
    <form
      // Remount when the tables change so the suggested name moves on to the next number.
      key={names.join("\n")}
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(readForm(e.currentTarget));
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <TableFields idPrefix="new-table" defaults={{ name: nextTableName(names, t("tablePrefix")), capacity: 10, shape: "round" }} />
      <Button type="submit" size="lg" pending={pending}>
        <Plus aria-hidden /> {t("addTable")}
      </Button>
    </form>
  );
}

/** No tables yet: one question sets up the whole room. */
function QuickSetup({ pending, onCreate }: { pending: boolean; onCreate: (v: { count: number; capacity: number; shape: TableShape }) => void }) {
  const t = useTranslations("seating");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        onCreate({ count: Number(data.get("count")), capacity: Number(data.get("capacity")), shape: readShape(data.get("shape")) });
      }}
      className="grid gap-4 rounded-2xl border bg-card p-6"
    >
      <div className="grid gap-1">
        <p className="font-heading text-2xl font-semibold">{t("quickTitle")}</p>
        <p className="text-base text-muted-foreground">{t("quickBody")}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid w-32 gap-1.5">
          <Label htmlFor="quick-count">{t("quickCount")}</Label>
          <Input id="quick-count" name="count" type="number" inputMode="numeric" min={1} max={40} defaultValue={10} required />
        </div>
        <div className="grid w-32 gap-1.5">
          <Label htmlFor="quick-capacity">{t("quickCapacity")}</Label>
          <Input id="quick-capacity" name="capacity" type="number" inputMode="numeric" min={1} max={MAX_TABLE_CAPACITY} defaultValue={10} required />
        </div>
        <div className="grid w-32 gap-1.5">
          <Label htmlFor="quick-shape">{t("shape")}</Label>
          <Select id="quick-shape" name="shape" defaultValue="round" className="h-8 py-0 md:text-base">
            {TABLE_SHAPES.map((shape) => (
              <option key={shape} value={shape}>
                {t(`shapes.${shape}`)}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" size="lg" pending={pending}>
          <Plus aria-hidden /> {t("quickCreate")}
        </Button>
      </div>
    </form>
  );
}

type TableCardProps = {
  table: BoardTable;
  canEdit: boolean;
  pending: boolean;
  beginDrag: BeginDrag;
  onSave: (v: TableValues, done: () => void) => void;
  onDelete: () => void;
  onUnseat: (seatId: string) => void;
};

/** The selected table: who sits there, with rename / resize / delete. Its guests can be dragged to another table. */
function TableCard({ table, canEdit, pending, beginDrag, onSave, onDelete, onUnseat }: TableCardProps) {
  const t = useTranslations("seating");
  const [editing, setEditing] = useState(false);
  const used = table.seats.length;
  const full = used >= table.capacity;
  const zone = table.shape === ZONE;
  return (
    <li className="grid min-w-0 content-start gap-3 rounded-2xl border bg-card p-4">
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(readForm(e.currentTarget), () => setEditing(false));
          }}
          className="flex flex-wrap items-end gap-2"
        >
          <TableFields idPrefix={`table-${table.id}`} defaults={table} />
          <div className="flex gap-2">
            <Button type="submit" pending={pending}>
              {t("save")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-heading text-xl font-semibold">{table.name}</p>
            <p className={cn("text-base lining-nums", full && !zone ? "font-medium text-success" : "text-muted-foreground")}>{zone ? t("areaNote") : t("occupancy", { used, capacity: table.capacity })}</p>
          </div>
          {canEdit && (
            <div className="flex shrink-0">
              <Button variant="ghost" size="icon" aria-label={t("editTable", { name: table.name })} onClick={() => setEditing(true)}>
                <Pencil aria-hidden />
              </Button>
              <Button variant="ghost" size="icon" aria-label={t("deleteTable", { name: table.name })} disabled={pending} onClick={onDelete}>
                <Trash2 aria-hidden />
              </Button>
            </div>
          )}
        </div>
      )}

      {zone ? null : used === 0 ? (
        <p className="text-base text-muted-foreground">{t("emptyTable")}</p>
      ) : (
        <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {table.seats.map((s) => (
            <li key={s.id} className={cn("flex items-center justify-between gap-2 text-base", canEdit && "cursor-grab")} onPointerDown={(e) => beginDrag(e, [s.guest.id], s.guest.name)}>
              <span className="flex min-w-0 items-center">
                {canEdit && <Grip />}
                <GuestName guest={s.guest} />
              </span>
              {canEdit && (
                <Button variant="ghost" size="icon-sm" aria-label={t("unseat", { name: s.guest.name })} disabled={pending} onClick={() => onUnseat(s.id)}>
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
