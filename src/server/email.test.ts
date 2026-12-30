import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { BRAND } from "@/lib/brand";
import { simpleHtml } from "./email";

const button = { label: "Open", href: "https://example.com/?a=1&b=2" };

it("signs an email to a host with our name and a pink button", () => {
  const html = simpleHtml("en", ["Hello <b>"], button);
  expect(html).toContain("Lotus &amp; Lamp");
  expect(html).toContain(`background:${BRAND.nelum}`);
  expect(html).toContain("Hello &lt;b&gt;");
});

it("keeps our brand out of an email to a guest", () => {
  const html = simpleHtml("si", ["ආයුබෝවන්"], button, "guest");
  expect(html).not.toContain("Lotus");
  expect(html).not.toContain(BRAND.nelum);
  expect(html).toContain(`background:${BRAND.plum}`);
});
