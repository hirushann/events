import { randomBytes } from "node:crypto";
import { createPool } from "mariadb";

// Test fixtures in plain SQL: Playwright loads specs as CommonJS and the generated Prisma client is ESM-only.
// Uses the same DATABASE_URL as the app under test.
const url = (process.env.DATABASE_URL ?? "mysql://root:root@localhost:3306/event_platform?allowPublicKeyRetrieval=true").replace(/^mysql:/, "mariadb:");
// One pool per worker, shared by every spec file in it, so specs must not end it; idle connections close by themselves.
export const pool = createPool(`${url}${url.includes("?") ? "&" : "?"}idleTimeout=5&minimumIdle=0`);
const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);

export const newId = () => `e2e${randomBytes(10).toString("hex")}`;
export const newToken = () => randomBytes(24).toString("base64url");

export async function createEvent(opts: { slug: string; openRsvp: boolean; functions: string[] }) {
  const eventId = newId();
  await pool.query(
    "INSERT INTO Event (id, type, slug, title, languages, status, openRsvp, updatedAt) VALUES (?, 'WEDDING', ?, 'E2E Wedding', '[\"en\"]', 'PUBLISHED', ?, NOW(3))",
    [eventId, opts.slug, opts.openRsvp],
  );
  const functionIds: string[] = [];
  for (const [i, name] of opts.functions.entries()) {
    const id = newId();
    await pool.query("INSERT INTO `Function` (id, eventId, name, startsAt, sortOrder, venueName, updatedAt) VALUES (?, ?, ?, ?, ?, 'Cinnamon Grand', NOW(3))", [
      id,
      eventId,
      name,
      new Date(Date.UTC(2030, 1, 14 + i, 4, 30)),
      i,
    ]);
    functionIds.push(id);
  }
  return { eventId, functionIds };
}

export async function createQuestion(eventId: string, functionId: string | null, label: string, options: string[]) {
  const id = newId();
  await pool.query(
    "INSERT INTO Question (id, eventId, functionId, label, type, options, required, updatedAt) VALUES (?, ?, ?, ?, 'SINGLE_CHOICE', ?, true, NOW(3))",
    [id, eventId, functionId, label, JSON.stringify(options)],
  );
  return id;
}

export async function createHousehold(h: { eventId: string; name: string; token: string; seatCap: number; plusOne?: boolean; phone?: string; members: string[]; functionIds: string[] }) {
  const id = newId();
  await pool.query("INSERT INTO Household (id, eventId, name, inviteToken, seatCap, plusOne, phone, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(3))", [
    id,
    h.eventId,
    h.name,
    h.token,
    h.seatCap,
    h.plusOne ?? false,
    h.phone ?? null,
  ]);
  for (const [i, name] of h.members.entries()) {
    await pool.query("INSERT INTO Guest (id, householdId, name, sortOrder, updatedAt) VALUES (?, ?, ?, ?, NOW(3))", [newId(), id, name, i]);
  }
  for (const fid of h.functionIds) {
    await pool.query("INSERT INTO HouseholdFunction (householdId, functionId, updatedAt) VALUES (?, ?, NOW(3))", [id, fid]);
  }
}

/** Live RSVPs of a household (by name) in the event. */
export async function rsvps(eventId: string, householdName: string) {
  const rows = await pool.query(
    `SELECT g.name, g.addedByGuest, r.functionId, r.status, r.answers FROM RSVP r
     JOIN Guest g ON g.id = r.guestId JOIN Household h ON h.id = g.householdId
     WHERE h.eventId = ? AND h.name = ? AND g.deletedAt IS NULL AND h.deletedAt IS NULL`,
    [eventId, householdName],
  );
  return (rows as { name: string; addedByGuest: number; functionId: string; status: string; answers: unknown }[]).map((r) => ({
    ...r,
    addedByGuest: !!r.addedByGuest,
    answers: json(r.answers),
  }));
}

export async function households(eventId: string) {
  return (await pool.query("SELECT name, phone, selfAdded, seatCap FROM Household WHERE eventId = ? AND deletedAt IS NULL", [eventId])) as {
    name: string;
    phone: string | null;
    selfAdded: number;
    seatCap: number;
  }[];
}

/** Deletes the event; foreign keys cascade to functions, households, guests and RSVPs. */
export const deleteEvent = (eventId: string) => pool.query("DELETE FROM Event WHERE id = ?", [eventId]);

/** The demo event's id (from the seed), to check another user can't open it. */
export async function demoEventId() {
  const rows = (await pool.query("SELECT id FROM Event WHERE slug = 'demo-wedding' LIMIT 1")) as { id: string }[];
  return rows[0]?.id ?? null;
}

/** Removes users created by e2e runs (accounts, sessions and memberships cascade). */
export const deleteUsersLike = (emailPattern: string) => pool.query("DELETE FROM User WHERE email LIKE ?", [emailPattern]);

export async function inviteToken(eventId: string, householdName: string) {
  const rows = (await pool.query("SELECT inviteToken FROM Household WHERE eventId = ? AND name = ? AND deletedAt IS NULL LIMIT 1", [eventId, householdName])) as { inviteToken: string }[];
  return rows[0]?.inviteToken ?? null;
}

/** The event's saved card design as JSON text (for "did the edit land" checks). */
/** The card last worked on. */
export async function designText(eventId: string) {
  const rows = (await pool.query("SELECT design FROM Design WHERE eventId = ? AND format = 'card' ORDER BY updatedAt DESC LIMIT 1", [eventId])) as { design: unknown }[];
  return rows[0] ? JSON.stringify(json(rows[0].design)) : "";
}

/** A password-reset link token for the user, stored the way src/server/account.ts stores it (SHA-256 only). */
export async function createResetToken(email: string) {
  const { createHash } = await import("node:crypto");
  const token = newToken();
  const rows = (await pool.query("SELECT id FROM User WHERE email = ?", [email])) as { id: string }[];
  await pool.query("INSERT INTO VerificationToken (identifier, token, expires) VALUES (?, ?, ?)", [
    `password-reset:${rows[0].id}`,
    createHash("sha256").update(token).digest("hex"),
    new Date(Date.now() + 60 * 60_000),
  ]);
  return token;
}

/** Makes the user (by email) the owner of an event. */
export async function addOwner(eventId: string, email: string) {
  await pool.query("INSERT INTO EventMember (id, eventId, userId, role, updatedAt) SELECT ?, ?, id, 'OWNER', NOW(3) FROM User WHERE email = ?", [newId(), eventId, email]);
}

export async function eventDeletedAt(eventId: string) {
  const rows = (await pool.query("SELECT deletedAt FROM Event WHERE id = ?", [eventId])) as { deletedAt: Date | null }[];
  return rows[0]?.deletedAt ?? null;
}

export async function userId(email: string) {
  const rows = (await pool.query("SELECT id FROM User WHERE email = ?", [email])) as { id: string }[];
  return rows[0]?.id ?? null;
}
export const deleteUserIds = (ids: string[]) => (ids.length ? pool.query("DELETE FROM User WHERE id IN (?)", [ids]) : Promise.resolve());
