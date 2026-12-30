import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { addOwner, createEvent, createResetToken, deleteEvent, deleteUserIds, eventDeletedAt, userId } from "./db";

// First run, forgot password and account settings. Users are e2e-acct-*@example.test, removed by id afterwards
// (a deleted account's email is anonymised, so a LIKE on the address wouldn't find it).

const PASSWORD = "e2e-password-123";
const RUN = randomBytes(3).toString("hex");
const users: string[] = [];
const events: string[] = [];

test.afterAll(async () => {
  for (const id of events) await deleteEvent(id);
  await deleteUserIds(users);
});

async function register(page: Page) {
  const email = `e2e-acct-${RUN}-${randomBytes(3).toString("hex")}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Your name").fill("Acct Host");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/events$/);
  users.push((await userId(email))!);
  return email;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a new host sees first-run guidance", async ({ page }) => {
  await register(page);
  await expect(page.getByText("It takes about five minutes")).toBeVisible();
  await page.getByRole("link", { name: "Create your first event" }).click();
  await expect(page).toHaveURL(/\/dashboard\/events\/new$/);
});

test("forgot password: request a link, set a new password, sign in with it", async ({ page }) => {
  const email = await register(page);
  await page.context().clearCookies();

  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If there's an account for that email, a reset link is on its way.")).toBeVisible();

  // The emailed token (only its hash is stored), made the same way.
  const token = await createResetToken(email);
  await page.goto(`/reset-password?token=${token}`);
  await page.getByLabel("New password").fill("brand-new-password");
  await page.getByLabel("Confirm password").fill("brand-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password has been changed.")).toBeVisible();
  await signIn(page, email, "brand-new-password");
  await expect(page).toHaveURL(/\/dashboard\/events$/);

  await page.goto(`/reset-password?token=${token}`); // single use
  await expect(page.getByText("This reset link has expired or was already used.")).toBeVisible();
});

test("settings: change name and password, then delete the account", async ({ page }) => {
  const email = await register(page);
  const slug = `e2e-acct-${RUN}-${randomBytes(2).toString("hex")}`;
  const { eventId } = await createEvent({ slug, openRsvp: false, functions: ["Reception"] });
  events.push(eventId);
  await addOwner(eventId, email);

  await page.goto("/dashboard/settings");
  await page.getByLabel("Name").fill("Renamed Host");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Your details are saved.")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Renamed Host");

  await page.getByLabel("Current password", { exact: true }).last().fill("wrong-password");
  await page.getByLabel("New password", { exact: true }).fill("another-password-1");
  await page.getByLabel("Confirm new password").fill("another-password-1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password isn't right.")).toBeVisible();
  // The form clears after a failed attempt.
  await page.getByLabel("Current password", { exact: true }).last().fill(PASSWORD);
  await page.getByLabel("New password", { exact: true }).fill("another-password-1");
  await page.getByLabel("Confirm new password").fill("another-password-1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password has been changed.")).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/settings$/); // still signed in, on the same page

  await page.getByLabel("Type DELETE to confirm").fill("nope");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Type DELETE to confirm.")).toBeVisible();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(await eventDeletedAt(eventId)).not.toBeNull();
  // (By content, not status: Next answers 200 for a page that was cached before the event went.)
  const gone = await (await page.request.get(`/e/${slug}`)).text();
  expect(gone).toContain("could not be found");
  expect(gone).not.toContain("E2E Wedding");
  await signIn(page, email, "another-password-1");
  await expect(page.getByRole("alert").filter({ hasText: "That email and password don't match." })).toBeVisible();
});
