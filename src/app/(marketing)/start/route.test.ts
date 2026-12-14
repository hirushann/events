import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { GET } from "./route";

const ref = (qs: string) => new URL(GET(new NextRequest(`http://localhost/start?${qs}`)).headers.get("location")!).searchParams.get("ref");
const go = (qs: string) => {
  const res = GET(new NextRequest(`http://localhost/start?${qs}`));
  const to = new URL(res.headers.get("location")!);
  return { status: res.status, path: to.pathname, callback: to.searchParams.get("callbackUrl") };
};

it("sends the typed names through sign-up into the wizard", () => {
  expect(go("type=WEDDING&a=Nethmi&b=Sahan")).toEqual({ status: 303, path: "/register", callback: "/dashboard/events/new?type=WEDDING&a=Nethmi&b=Sahan" });
});

it("splits one names field and keeps the card language", () => {
  expect(go("names=Nethmi+%26+Sahan&lang=ta").callback).toBe("/dashboard/events/new?lang=ta&a=Nethmi&b=Sahan");
});

it("passes on only known keys, and stays on this site", () => {
  const { callback } = go("a=Nethmi&callbackUrl=https://evil.example&x=1");
  expect(callback).toBe("/dashboard/events/new?a=Nethmi");
  expect(go("").callback).toBe("/dashboard/events/new");
});

it("carries the template from a guest page's \"Create your own\" link", () => {
  expect(go("type=WEDDING&tpl=wedding-royal-doors&ref=invite").callback).toBe("/dashboard/events/new?type=WEDDING&tpl=wedding-royal-doors");
});

it("keeps where the visitor came from for the new account, and drops anything odd", () => {
  expect(ref("type=WEDDING&ref=invite:demo-wedding")).toBe("invite:demo-wedding");
  expect(ref("ref=%3Cscript%3E")).toBeNull();
  expect(ref("a=Nethmi")).toBeNull();
});
