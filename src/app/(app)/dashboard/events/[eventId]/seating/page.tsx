import { FeatureLock } from "@/components/feature-lock";
import { eventHas } from "@/server/features";
import { Armchair, FileDown, Hourglass, LayoutGrid, Printer, UserCheck } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { StatTile } from "@/components/stat-tile";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { autoPosition, readShape, ZONE } from "@/lib/seating";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { SeatingBoard, type BoardGuest, type BoardTable } from "./seating-board";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "seating");

export default async function SeatingPage({ params, searchParams }: PageProps<"/dashboard/events/[eventId]/seating">) {
  const { eventId } = await params;
  const { f } = await searchParams;
  const { event, role } = await requireEventAccess(eventId);
  const t = await getTranslations("seating");
  if (!(await eventHas(event.plan, "seating"))) return <FeatureLock eventId={event.id} plan={event.plan} feature="seating" />;
  const base = `/dashboard/events/${event.id}`;

  const functions = await db.function.findMany({
    where: { eventId: event.id },
    orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }],
    select: { id: true, name: true },
  });
  if (functions.length === 0) {
    return (
      <EmptyState icon={Armchair} title={t("title")} body={t("noFunctions")}>
        <Link href={base} className={buttonVariants({ size: "lg" })}>
          {t("addFunction")}
        </Link>
      </EmptyState>
    );
  }
  // Default to the reception: that's where seating usually matters.
  const fn = functions.find((x) => x.id === f) ?? functions.find((x) => /reception/i.test(x.name)) ?? functions[0];

  const [tables, guests] = await Promise.all([
    db.table.findMany({
      where: { functionId: fn.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        capacity: true,
        x: true,
        y: true,
        shape: true,
        seats: { where: { guestId: { not: null } }, orderBy: { number: "asc" }, select: { id: true, guestId: true } },
      },
    }),
    db.guest.findMany({
      where: { household: { eventId: event.id, deletedAt: null, invitations: { some: { functionId: fn.id } } } },
      orderBy: [{ household: { name: "asc" } }, { sortOrder: "asc" }],
      select: {
        id: true,
        name: true,
        isChild: true,
        deletedAt: true,
        household: { select: { id: true, name: true } },
        rsvps: { where: { functionId: fn.id }, select: { status: true } },
      },
    }),
  ]);

  const byId = new Map(
    guests.map((g): [string, BoardGuest] => [
      g.id,
      { id: g.id, name: g.name, isChild: g.isChild, removed: !!g.deletedAt, household: g.household.name, householdId: g.household.id, status: g.rsvps[0]?.status ?? "PENDING" },
    ]),
  );
  const boardTables: BoardTable[] = tables.map((tb, i) => ({
    id: tb.id,
    name: tb.name,
    capacity: tb.capacity,
    shape: readShape(tb.shape),
    ...(tb.x === null || tb.y === null ? autoPosition(i) : { x: tb.x, y: tb.y }),
    seats: tb.seats.flatMap((s) => {
      const guest = byId.get(s.guestId!);
      return guest ? [{ id: s.id, guest }] : [];
    }),
  }));
  const seated = new Set(boardTables.flatMap((tb) => tb.seats.map((s) => s.guest.id)));
  // Waiting for a seat: invited, still on the list, and not declined (pending replies can be planned ahead).
  const unseated = [...byId.values()].filter((g) => !seated.has(g.id) && !g.removed && g.status !== "DECLINED");
  const attending = [...byId.values()].filter((g) => !g.removed && g.status === "ATTENDING").length;
  const seatedAttending = [...byId.values()].filter((g) => seated.has(g.id) && g.status === "ATTENDING").length;
  const invitedCount = [...byId.values()].filter((g) => !g.removed).length;
  const seats = tables.reduce((sum, tb) => sum + tb.capacity, 0);

  const stats = [
    { icon: LayoutGrid, label: t("stats.tables"), value: tables.filter((tb) => tb.shape !== ZONE).length },
    { icon: Armchair, label: t("stats.seats"), value: seats },
    { icon: UserCheck, label: t("stats.seated"), value: t("stats.ofAttending", { seated: seatedAttending, attending }) },
    { icon: Hourglass, label: t("stats.waiting"), value: unseated.length },
  ];

  return (
    // data-wide: the dashboard layout gives this screen the whole window, like the designer.
    <div data-wide className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="text-2xl">{t("titleFor", { name: fn.name })}</h2>
          <p className="text-base text-muted-foreground">{t("subtitle")}</p>
        </div>
        {tables.some((tb) => tb.shape !== ZONE) && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/print/seating/${event.id}?f=${fn.id}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
              <Printer aria-hidden /> {t("print.open")}
            </Link>
            <a href={`/api/events/${event.id}/seating/${fn.id}`} download className={buttonVariants({ variant: "outline", size: "lg" })}>
              <FileDown aria-hidden /> {t("export.download")}
            </a>
          </div>
        )}
      </div>

      {functions.length > 1 && (
        <nav aria-label={t("pickFunction")} className="flex flex-wrap items-center gap-2">
          <span className="text-base font-medium text-muted-foreground">{t("pickFunction")}:</span>
          {functions.map((x) => (
            <Link
              key={x.id}
              href={`${base}/seating?f=${x.id}`}
              aria-current={x.id === fn.id ? "page" : undefined}
              className={cn(buttonVariants({ variant: x.id === fn.id ? "default" : "outline", size: "lg" }))}
            >
              {x.name}
            </Link>
          ))}
        </nav>
      )}

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((s) => (
          <StatTile key={s.label} {...s} />
        ))}
      </dl>

      <SeatingBoard eventId={event.id} functionId={fn.id} tables={boardTables} unseated={unseated} guestsHref={invitedCount === 0 ? `${base}/guests` : undefined} canEdit={role !== "HELPER"} />
    </div>
  );
}
