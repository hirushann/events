/** Where a sign-up came from (`?ref=invite:demo-wedding`): a short safe label kept on the account, or null. */
export function signupSource(value: unknown): string | null {
  const ref = typeof value === "string" ? value.trim() : "";
  return /^[A-Za-z0-9][A-Za-z0-9:_-]{0,99}$/.test(ref) ? ref.toLowerCase() : null;
}
