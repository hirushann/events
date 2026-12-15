import { expect, it } from "vitest";
import { supportContact } from "./support";

it("shows a support contact only once it is set, and only when it is a number or an address", () => {
  expect(supportContact({})).toEqual({ whatsapp: null, email: null });
  expect(supportContact({ SUPPORT_WHATSAPP: "077 123 4567", SUPPORT_EMAIL: " help@example.com " })).toEqual({
    whatsapp: { href: "https://wa.me/94771234567", label: "077 123 4567" },
    email: { href: "mailto:help@example.com", label: "help@example.com" },
  });
  expect(supportContact({ SUPPORT_WHATSAPP: "call us", SUPPORT_EMAIL: "javascript:alert(1)" })).toEqual({ whatsapp: null, email: null });
});
