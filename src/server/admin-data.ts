import "server-only";
import type { ErrorSource, EventStatus, PaymentStatus } from "@/generated/prisma/client";
import { dailyCounts } from "@/lib/admin";
import { isAdminEmail, requirePlatformAdmin } from "./admin";
import { db } from "./db";

// What the platform admin sees: every account, event and payment. The only queries in the app that are not scoped
// to an event the user is a member of, so each one checks for a platform admin itself. Read-only (the two support
// actions are in the admin area's actions.ts), and no guest names or phone numbers: those belong to the hosts.

type Page = { q: string; skip: number; take: number };
const live = { deletedAt: null } as const;
const DAYS = 30;

export async function adminTotals() {
  await requirePlatformAdmin();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const monthAgo = new Date(Date.now() - DAYS * 86_400_000);
  const [month, users, newUsers, byStatus, byPlan, households, paid, pending, messages, sources, latestUsers, latestPayments] = await Promise.all([
    Promise.all([
      db.user.findMany({ where: { ...live, createdAt: { gt: monthAgo } }, select: { createdAt: true }, take: 20_000 }),
      db.event.count({ where: { ...live, createdAt: { gt: monthAgo } } }),
      db.payment.aggregate({ where: { status: "PAID", currency: "LKR", createdAt: { gt: monthAgo } }, _sum: { amount: true } }),
    ]),
    db.user.count({ where: live }),
    db.user.count({ where: { ...live, createdAt: { gt: weekAgo } } }),
    db.event.groupBy({ by: ["status"], where: live, _count: true }),
    db.event.groupBy({ by: ["plan"], where: live, _count: true }),
    db.household.count({ where: { ...live, event: live } }),
    db.payment.aggregate({ where: { status: "PAID", currency: "LKR" }, _sum: { amount: true }, _count: true }),
    db.payment.count({ where: { status: "PENDING" } }),
    db.message.groupBy({ by: ["channel"], _count: true }),
    db.user.groupBy({ by: ["signupSource"], where: { signupSource: { not: null } }, _count: true, orderBy: { _count: { signupSource: "desc" } }, take: 50 }),
    db.user.findMany({ where: live, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, email: true, createdAt: true } }),
    db.payment.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, amount: true, currency: true, status: true, plan: true, credits: true, createdAt: true, user: { select: { email: true } } } }),
  ]);
  const count = (status: EventStatus) => byStatus.find((s) => s.status === status)?._count ?? 0;
  return {
    users,
    newUsers,
    events: byStatus.reduce((n, s) => n + s._count, 0),
    published: count("PUBLISHED"),
    draft: count("DRAFT"),
    byPlan: byPlan.map((p) => ({ plan: p.plan, count: p._count })),
    households,
    revenue: Number(paid._sum.amount ?? 0),
    paid: paid._count,
    pending,
    messages: messages.map((m) => ({ channel: m.channel, count: m._count })),
    sources: sources.map((s) => ({ source: s.signupSource ?? "", count: s._count })),
    latestUsers,
    latestPayments,
    // The last 30 days: sign-ups a day (oldest first), new events and rupees paid in.
    month: { daily: dailyCounts(month[0].map((u) => u.createdAt), DAYS), users: month[0].length, events: month[1], revenue: Number(month[2]._sum.amount ?? 0) },
  };
}

export async function adminUsers({ q, skip, take }: Page) {
  await requirePlatformAdmin();
  const where = { ...live, ...(q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : {}) };
  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: { id: true, name: true, email: true, emailVerified: true, disabledAt: true, signupSource: true, intendedPlan: true, createdAt: true, _count: { select: { memberships: true } } },
    }),
  ]);
  // `admin`: on the admin list, so it can't be disabled from here.
  return { total, rows: rows.map((u) => ({ ...u, admin: isAdminEmail(u.email) })) };
}

export async function adminEvents({ q, skip, take, status }: Page & { status: EventStatus | null }) {
  await requirePlatformAdmin();
  const where = { ...live, ...(status ? { status } : {}), ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }] } : {}) };
  const [total, rows] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: {
        id: true,
        title: true,
        slug: true,
        type: true,
        status: true,
        plan: true,
        createdAt: true,
        members: { where: { role: "OWNER" }, take: 1, select: { user: { select: { email: true } } } },
        _count: { select: { households: { where: live } } },
      },
    }),
  ]);
  return { total, rows };
}

export async function adminPayments({ q, skip, take, status }: Page & { status: PaymentStatus | null }) {
  await requirePlatformAdmin();
  const where = { ...(status ? { status } : {}), ...(q ? { OR: [{ user: { email: { contains: q } } }, { providerRef: { contains: q } }, { id: q }] } : {}) };
  const [total, rows] = await Promise.all([
    db.payment.count({ where }),
    db.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: { id: true, amount: true, currency: true, status: true, plan: true, credits: true, provider: true, providerRef: true, createdAt: true, user: { select: { email: true } }, event: { select: { title: true } }, discount: true, coupon: { select: { code: true } } },
    }),
  ]);
  return { total, rows };
}

/** The whole catalogue, in gallery order, with how many cards were made from each template. */
export async function adminTemplates() {
  await requirePlatformAdmin();
  return db.template.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, key: true, name: true, style: true, language: true, isActive: true, _count: { select: { designs: true } } } });
}

/** Every coupon, newest first, with how many paid checkouts used it and how much it has taken off in all. */
export async function adminCoupons() {
  await requirePlatformAdmin();
  const [coupons, uses] = await Promise.all([
    db.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    db.payment.groupBy({ by: ["couponId"], where: { couponId: { not: null }, status: "PAID" }, _count: true, _sum: { discount: true } }),
  ]);
  return coupons.map((c) => {
    const use = uses.find((u) => u.couponId === c.id);
    return { ...c, used: use?._count ?? 0, given: Number(use?._sum.discount ?? 0) };
  });
}

/** The error log, most recently seen first. `status` is the source (page, action, …). */
export async function adminErrors({ q, skip, take, status }: Page & { status: ErrorSource | null }) {
  await requirePlatformAdmin();
  const where = { ...(status ? { source: status } : {}), ...(q ? { OR: [{ message: { contains: q } }, { path: { contains: q } }, { place: { contains: q } }] } : {}) };
  const [total, rows] = await Promise.all([db.errorLog.count({ where }), db.errorLog.findMany({ where, orderBy: { lastSeenAt: "desc" }, skip, take })]);
  return { total, rows };
}

/** How many different errors were seen in the last 24 hours, for the overview's warning. */
export async function adminRecentErrors() {
  await requirePlatformAdmin();
  return db.errorLog.count({ where: { lastSeenAt: { gt: new Date(Date.now() - 86_400_000) } } });
}
