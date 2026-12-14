import { type NextRequest, NextResponse } from "next/server";
import { signupSource } from "@/lib/signup-source";

// Home page forms (no JavaScript needed): carry the typed names and card language through sign-up into the
// create-event wizard. Only known keys are passed on; the wizard validates them again (wizardPrefill).
export function GET(req: NextRequest) {
  const wizard = new URLSearchParams();
  for (const key of ["type", "a", "b", "lang", "tpl"]) {
    const value = req.nextUrl.searchParams.get(key)?.trim().slice(0, 90);
    if (value) wizard.set(key, value);
  }
  // One "names" field ("Nethmi & Sahan") is split into the two honorees.
  const names = req.nextUrl.searchParams.get("names")?.split(/\s*(?:&|\band\b|,)\s*/i).filter(Boolean) ?? [];
  if (names[0] && !wizard.has("a")) wizard.set("a", names[0].slice(0, 90));
  if (names[1] && !wizard.has("b")) wizard.set("b", names[1].slice(0, 90));
  const register = new URL("/register", req.url);
  register.searchParams.set("callbackUrl", `/dashboard/events/new${wizard.size ? `?${wizard}` : ""}`);
  // Where the visitor came from (a guest page's "Create your own invitation" link) is kept on the new account.
  const ref = signupSource(req.nextUrl.searchParams.get("ref"));
  if (ref) register.searchParams.set("ref", ref);
  return NextResponse.redirect(register, 303);
}
