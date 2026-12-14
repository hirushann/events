import { expect, it } from "vitest";
import { signupSource } from "./signup-source";

it("keeps a short safe label for where a sign-up came from", () => {
  expect(signupSource("invite:demo-wedding")).toBe("invite:demo-wedding");
  expect(signupSource(" Invite ")).toBe("invite");
  for (const bad of ["", null, undefined, 5, "<script>", "a b", ":x", "x".repeat(101)]) expect(signupSource(bad)).toBeNull();
});
