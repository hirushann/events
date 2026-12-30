import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { deleteUsersLike, demoEventId } from "./db";

// Email + password sign-in (Credentials provider, JWT sessions). Users are created through the register page
// with an e2e-*@example.test address and deleted afterwards.

const PASSWORD = "e2e-password-123";
// Projects run this file in parallel workers: each worker only creates and deletes its own users.
const RUN = randomBytes(3).toString("hex");
const email = () => `e2e-${RUN}-${randomBytes(3).toString("hex")}@example.test`;

test.afterAll(async () => {
  await deleteUsersLike(`e2e-${RUN}-%@example.test`);
});

async function registerUser(page: Page, address: string) {
  await page.goto("/register");
  await page.getByLabel("Your name").fill("E2E Host");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/dashboard\/events$/);
}

async function signIn(page: Page, address: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("register, sign out, sign back in with email and password", async ({ page }) => {
  const address = email();
  await registerUser(page, address);
  await expect(page.getByRole("heading", { name: "Events" })).toBeVisible();

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/); // signed out, back on the home page
  await page.goto("/dashboard/events");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);

  await signIn(page, address.toUpperCase(), PASSWORD); // emails are case-insensitive
  await expect(page).toHaveURL(/\/dashboard\/events$/);
});

test("clear errors for a wrong password, a taken email and mismatched passwords", async ({ page }) => {
  const address = email();
  await registerUser(page, address);
  await page.context().clearCookies();

  await signIn(page, address, "not-the-password");
  await expect(page.getByRole("alert").filter({ hasText: "That email and password don't match." })).toBeVisible();

  await page.goto("/register");
  await page.getByLabel("Your name").fill("Someone");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill("different-password");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByText("The passwords don't match.")).toBeVisible();

  // Fields are checked first; with matching passwords the taken address is reported.
  await expect(page.getByLabel("Confirm password")).toHaveValue(""); // React clears the form after the answer
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByText("An account with this email already exists. Sign in instead.")).toBeVisible();
});

test("a signed-in host can't open another host's event", async ({ page }) => {
  const id = await demoEventId();
  test.skip(!id, "needs the seeded demo event (npm run setup)");
  await registerUser(page, email());
  const res = await page.goto(`/dashboard/events/${id}`);
  // Dev answers 404; a production build has already streamed the shell (200) when the access check calls notFound().
  expect([200, 404]).toContain(res?.status());
  await expect(page.getByText("This page isn't here")).toBeVisible();
  await expect(page.getByText("Amaya & Dinuk")).toHaveCount(0);
});
