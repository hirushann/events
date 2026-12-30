import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createEvent, createHousehold, createQuestion, deleteEvent, households, newToken, rsvps } from "./db";

// Needs the app running against the same DATABASE_URL, e.g.
//   PLAYWRIGHT_BASE_URL=http://localhost:3002 DATABASE_URL=… npx playwright test e2e/rsvp.spec.ts
// Each worker builds its own event with a fresh slug (so the cached guest page never serves stale settings)
// and deletes it afterwards.

let slug: string;
let eventId: string;
let fnIds: string[];
let mealId: string;
const token = newToken();

test.beforeAll(async () => {
  slug = `e2e-rsvp-${randomBytes(4).toString("hex")}`;
  ({ eventId, functionIds: fnIds } = await createEvent({ slug, openRsvp: true, functions: ["Poruwa ceremony", "Reception", "Homecoming"] }));
  mealId = await createQuestion(eventId, fnIds[1], "Meal preference", ["Vegetarian", "Chicken"]);
  await createHousehold({
    eventId,
    name: "Silva family",
    token,
    seatCap: 4,
    phone: "+94771230000",
    members: ["Nimal Silva", "Kamala Silva", "Ruwan Silva", "Dilani Silva"],
    functionIds: fnIds,
  });
});

test.afterAll(async () => {
  await deleteEvent(eventId);
});

/** Opens the page and, unless this browser has opened the invitation before (the page then skips it), the envelope. */
async function openInvitation(page: Page, url: string) {
  await page.goto(url);
  const seen = await page.evaluate(() => document.documentElement.hasAttribute("data-envelope-seen"));
  if (!seen) await page.getByRole("button", { name: "Open the invitation" }).click();
  await expect(page.locator("#rsvp")).toBeVisible();
}
const thanks = (page: Page) => expect(page.getByText("Thank you! We've received your reply.")).toBeVisible();

test("personal link: a 4-person household replies in under 30 seconds, then changes it", async ({ page }) => {
  const started = Date.now();
  await openInvitation(page, `/e/${slug}?t=${token}`);
  await page.getByRole("button", { name: "Everyone's coming" }).click();
  for (const meal of await page.getByText("Vegetarian", { exact: true }).all()) await meal.click();
  await page.getByRole("button", { name: "Send reply" }).click();
  await thanks(page);
  expect(Date.now() - started).toBeLessThan(30_000);

  const saved = await rsvps(eventId, "Silva family");
  expect(saved).toHaveLength(12); // 4 people × 3 functions
  expect(saved.every((r) => r.status === "ATTENDING")).toBe(true);
  expect(saved.filter((r) => r.functionId === fnIds[1]).map((r) => r.answers)).toEqual(Array(4).fill({ [mealId]: "Vegetarian" }));

  // Summary with calendar links, then a change: Dilani can't come to the reception.
  // (The schedule further down has its own calendar links.)
  const summary = page.locator("#rsvp");
  await expect(summary.getByRole("link", { name: "Add to calendar (.ics)" })).toHaveAttribute("href", `/e/${slug}/calendar?t=${token}&l=en`);
  await expect(summary.getByRole("link", { name: "Add to Google Calendar" })).toHaveCount(3);
  await page.getByRole("button", { name: "Change my response" }).click();
  await page.getByRole("group", { name: "Dilani Silva – Reception" }).getByRole("button", { name: "Can't make it" }).click();
  await page.getByRole("button", { name: "Send reply" }).click();
  await thanks(page);
  const dilani = (await rsvps(eventId, "Silva family")).find((r) => r.name === "Dilani Silva" && r.functionId === fnIds[1]);
  expect(dilani).toMatchObject({ status: "DECLINED", answers: {} });

  // Reloading shows the saved reply, and the .ics has the three functions someone attends.
  await openInvitation(page, `/e/${slug}?t=${token}`);
  await expect(page.getByRole("button", { name: "Change my response" })).toBeVisible();
  const ics = await page.request.get(`/e/${slug}/calendar?t=${token}`);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect((await ics.text()).match(/BEGIN:VEVENT/g)).toHaveLength(3);
});

test("personal link: required questions, invited functions only, plus-one seat", async ({ page }) => {
  const coupleToken = newToken();
  await createHousehold({ eventId, name: "Perera couple", token: coupleToken, seatCap: 2, plusOne: true, members: ["Sunil Perera", "Chamari Perera"], functionIds: [fnIds[1]] });
  await openInvitation(page, `/e/${slug}?t=${coupleToken}`);
  await expect(page.getByRole("group", { name: /Homecoming/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Everyone's coming" }).click();
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Please answer the questions marked *." })).toBeVisible();
  expect(await rsvps(eventId, "Perera couple")).toHaveLength(0);

  await page.getByRole("button", { name: "+ Add your plus-one" }).click();
  await expect(page.getByRole("button", { name: /^\+ Add/ })).toHaveCount(0); // seat cap 2 + plus-one = 3: full
  await page.getByRole("textbox", { name: "Guest's name" }).fill("Kasun");
  await page.getByRole("group", { name: "Kasun – Reception" }).getByRole("button", { name: "Attending" }).click();
  for (const meal of await page.getByText("Chicken", { exact: true }).all()) await meal.click();
  await page.getByRole("button", { name: "Send reply" }).click();
  await thanks(page);
  const saved = await rsvps(eventId, "Perera couple");
  expect(saved.map((r) => [r.name, r.addedByGuest, r.status]).sort()).toEqual([
    ["Chamari Perera", false, "ATTENDING"],
    ["Kasun", true, "ATTENDING"],
    ["Sunil Perera", false, "ATTENDING"],
  ]);
});

test("open link: a new guest adds themself, and a known phone is sent to its personal link", async ({ page }) => {
  const phone = `070${Math.floor(1_000_000 + Math.random() * 8_999_999)}`;
  await openInvitation(page, `/e/${slug}`);
  await page.getByLabel("Your name").fill("Walk-in Guest");
  await page.getByLabel("Phone number (WhatsApp)").fill(phone);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\?t=[A-Za-z0-9_-]{32}/);
  await expect(page.getByText("Walk-in Guest", { exact: true })).toBeVisible();

  // One person: no "Everyone's coming" shortcut, they answer each function themselves.
  await expect(page.getByRole("button", { name: "Everyone's coming" })).toHaveCount(0);
  for (const yes of await page.getByRole("button", { name: "Attending", exact: true }).all()) await yes.click();
  await page.getByText("Chicken", { exact: true }).click();
  await page.getByRole("button", { name: "Send reply" }).click();
  await thanks(page);
  expect(await households(eventId)).toContainEqual({ name: "Walk-in Guest", phone, selfAdded: 1, seatCap: 1 });
  expect(await rsvps(eventId, "Walk-in Guest")).toHaveLength(3);

  // The Silvas' phone written another way → no new household, and nothing about theirs is shown.
  await openInvitation(page, `/e/${slug}`);
  await page.getByLabel("Your name").fill("Nimal");
  await page.getByLabel("Phone number (WhatsApp)").fill("077 123 0000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/This number is already on the guest list/)).toBeVisible();
  await expect(page.getByText(/Kamala Silva/)).toHaveCount(0);
  expect((await households(eventId)).filter((h) => h.selfAdded)).toHaveLength(1);
});

test("a tap before the page's code has loaded still opens the invitation", async ({ page }) => {
  // Hold every script back, as on a slow phone, until the guest has tapped.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`/e/${slug}?t=${token}`, { waitUntil: "commit" });
  await page.getByRole("button", { name: "Open the invitation" }).click();
  release();
  await expect(page.locator("[data-envelope]")).toHaveCount(0);
  await expect(page.locator("#rsvp")).toBeVisible();
  await expect(page.locator("main")).not.toHaveAttribute("inert");
});
