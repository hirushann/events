import { randomBytes } from "node:crypto";
import { expect, test, type Page, type Route } from "@playwright/test";
import { deleteEvent, deleteUsersLike, designText, inviteToken } from "./db";

// A new host's whole first run through the UI: register → wedding with two functions → template, text and photo
// edit → publish → five households by hand plus the sample CSV → personal-link and open-link RSVPs → dashboard
// and caterer PDF → sign out and back in. Needs PROTOTYPE_MODE (local uploads) or R2 for the photo step.

/** Sets a date-time picker (src/components/date-time-picker.tsx) to the 10th of next month at the given time. */
async function pickDateTime(page: Page, label: string, hour: string, minute: string, period: "am" | "pm") {
  await page.getByLabel(label).click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: /\s10,/ }).click(); // day buttons are named like "Saturday, April 10, 2027"
  // The app's own select (src/components/form.tsx): open it, then pick the option by its text.
  const choose = async (name: string, option: string) => {
    await page.getByLabel(name).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };
  await choose("Hour", hour);
  await choose("Minute", minute.padStart(2, "0"));
  await choose("AM or PM", period.toUpperCase());
  await page.getByRole("button", { name: "Done" }).click();
}

const RUN = randomBytes(3).toString("hex");
const EMAIL = `e2e-flow-${RUN}@example.test`;
const PASSWORD = "e2e-flow-password";
const SLUG = `e2e-flow-${RUN}`;
let eventId: string | undefined;

// 1×1 PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test.beforeEach(({}, info) => test.skip(info.project.name !== "chromium", "one desktop run covers the flow"));
test.afterAll(async () => {
  if (eventId) await deleteEvent(eventId);
  await deleteUsersLike(`e2e-flow-${RUN}@example.test`);
});

const thanks = (page: Page) => expect(page.getByText("Thank you! We've received your reply.")).toBeVisible();

test("new host: register, set up a wedding, collect RSVPs, sign out and back in", async ({ page, browser }) => {
  test.setTimeout(180_000);

  // The names typed on the home page write onto the card, then carry through sign-up into the wizard.
  await page.goto("/");
  await page.getByRole("textbox", { name: "Your name" }).fill("Nethmi");
  await page.getByRole("textbox", { name: "Your partner's name" }).fill("Sahan");
  await page.getByRole("button", { name: "Make this invitation" }).click();
  await expect(page).toHaveURL(/\/register\?callbackUrl=/);
  await page.getByLabel("Your name").fill("Flow Host");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/events\/new\?/);

  // Wedding with its first function from the wizard, the second from the overview.
  await expect(page.getByLabel("First name on the card")).toHaveValue("Nethmi");
  await expect(page.getByLabel("Second name on the card")).toHaveValue("Sahan");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel("Function name").fill("Poruwa ceremony");
  await pickDateTime(page, "Starts", "9", "30", "am");
  await page.getByLabel("Venue").fill("Shangri-La Colombo");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel("Event link").fill(SLUG);
  await page.getByRole("button", { name: "Create event" }).click();
  // A new event opens on the template picker.
  await expect(page).toHaveURL(/\/dashboard\/events\/(?!new\b)[^/?]+\/design(\?|$)/);
  eventId = new URL(page.url()).pathname.split("/").at(-2)!;
  await page.goto(`/dashboard/events/${eventId}`);

  await page.getByRole("button", { name: "Add function" }).click();
  await page.getByLabel("Function name").fill("Reception");
  await pickDateTime(page, "Starts", "6", "30", "pm");
  await page.getByLabel("Venue").fill("Shangri-La Colombo");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Reception")).toBeVisible();

  // Template, then edit a line of text and add a photo; autosave stores both.
  // (?new=1: the event may already have the card shown on the home page, and Design would open that one.)
  await page.goto(`/dashboard/events/${eventId}/design?new=1`);
  // "Use this template" plays the opening with the couple's names; the host then keeps it or tries another.
  await page.getByRole("listitem").filter({ hasText: "Starlit Gateway" }).first().getByRole("link", { name: "Use this template" }).click();
  await page.locator("[data-envelope] button").first().click();
  await page.getByRole("button", { name: "Keep this design" }).click();
  await page.getByLabel("Upload image").setInputFiles({ name: "couple.png", mimeType: "image/png", buffer: PNG });
  // Wait for the photo: it is selected when its upload ends, which would close a text box opened before then.
  await expect.poll(() => designText(eventId!), { timeout: 15_000 }).toMatch(/"src":"\/uploads\/events\/[^"]+\.png"/);
  await page.getByRole("tab", { name: "Arrange" }).click();
  await page.getByRole("button", { name: /^Together with their families/ }).click();
  // On a slow connection, edits made while a save is still on its way are saved after it, not refused as someone else's.
  const slowSave = async (route: Route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 4_000));
    await route.continue();
  };
  let refused = 0;
  page.on("response", async (r) => {
    if (r.request().method() === "POST" && (await r.text().catch(() => "")).includes('"error":"conflict"')) refused++;
  });
  await page.route("**/design**", slowSave);
  for (const text of ["Together", "Together with", "Together with our families"]) {
    await page.locator("#el-text").fill(text);
    await page.waitForTimeout(1_600); // longer than the autosave delay, so each edit asks for its own save
  }
  await page.locator("#el-text").fill("Together with our families, we invite you to the wedding of");
  await expect.poll(() => designText(eventId!), { timeout: 25_000 }).toContain("we invite you to the wedding of");
  await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 15_000 });
  expect(refused).toBe(0);
  await page.unroute("**/design**", slowSave);

  // Publishing asks first (no guests yet), then shows the live link to send.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Publish without guests?" })).toBeVisible();
  await page.getByRole("button", { name: "Publish anyway" }).click();
  await expect(page.getByRole("heading", { name: "Your invitation is live" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send on WhatsApp" })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: "Back to draft" })).toBeVisible();

  // Five households by hand, then the sample spreadsheet (four more).
  await page.getByRole("link", { name: "Guests", exact: true }).click();
  const added = ["Fernando", "Gunawardena", "Dissanayake", "Wickramasinghe", "Bandara"];
  for (const [i, family] of added.entries()) {
    await page.getByRole("button", { name: "Add household" }).first().click();
    await page.getByLabel("Household name").fill(`${family} family`);
    await page.getByRole("textbox", { name: "Phone" }).fill(`077 200 000${i}`);
    await page.getByLabel("Members 1").fill(`Kasun ${family}`);
    if (i === 0) {
      await page.getByRole("button", { name: "Add member" }).click();
      await page.getByLabel("Members 2").fill(`Dilini ${family}`);
    }
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: `Select ${family} family` })).toBeVisible();
  }
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByLabel("Spreadsheet (.csv or .xlsx)").setInputFiles("public/guest-list-sample.csv"); // reads the file at once
  await page.getByRole("button", { name: "Check rows" }).click();
  await page.getByRole("button", { name: "Import 4 households" }).click();
  await expect(page.getByText("Imported 4 households.")).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();

  // Personal link: the Fernandos (2 people) are all coming.
  const token = await inviteToken(eventId, "Fernando family");
  const guest = await browser.newPage();
  await guest.goto(`/e/${SLUG}?t=${token}`);
  await guest.getByRole("button", { name: "Open the invitation" }).click();
  await guest.getByRole("button", { name: "Everyone's coming" }).click();
  await guest.getByRole("button", { name: "Send reply" }).click();
  await thanks(guest);

  // Open link: turn it on, then a guest not on the list replies with name and phone. (This browser has opened the
  // invitation already, so the envelope is skipped.)
  await page.getByRole("link", { name: "RSVPs" }).click();
  await page.getByLabel("Let anyone with the public link reply").click(); // saved by a server action, then re-rendered checked
  await expect(page.getByLabel("Let anyone with the public link reply")).toBeChecked();
  await expect(async () => {
    await guest.goto(`/e/${SLUG}`);
    await expect(guest.getByLabel("Your name")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await guest.getByLabel("Your name").fill("Ruwan Jayasinghe");
  await guest.getByLabel("Phone number (WhatsApp)").fill("0779998877");
  await guest.getByRole("button", { name: "Continue", exact: true }).click();
  // One person: no "Everyone's coming" shortcut, they answer each function themselves.
  await expect(guest.getByRole("button", { name: "Attending", exact: true }).first()).toBeVisible();
  for (const yes of await guest.getByRole("button", { name: "Attending", exact: true }).all()) await yes.click();
  await guest.getByRole("button", { name: "Send reply" }).click();
  await thanks(guest);
  await guest.close();

  // Dashboard: 2 of 10 households replied, 3 people coming to each function; caterer report is a PDF.
  await page.reload();
  await expect(page.getByText("2/10")).toBeVisible();
  await expect(page.getByText("3 attending · 0 declined")).toHaveCount(2);
  const pdf = await page.request.get((await page.getByRole("link", { name: "Caterer report (PDF)" }).first().getAttribute("href"))!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");

  // Sign out and back in.
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/dashboard/events");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: /Nethmi/ })).toBeVisible();
});
