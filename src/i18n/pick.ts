// Subset of a messages object by namespace paths ("guests", "guest.sections"), keeping the nesting.
type Messages = Record<string, unknown>;

export function pickMessages(messages: Messages, paths: readonly string[]): Messages {
  const out: Messages = {};
  for (const path of paths) {
    const keys = path.split(".");
    let src: unknown = messages;
    for (const k of keys) src = src && typeof src === "object" ? (src as Messages)[k] : undefined;
    if (src === undefined) continue;
    let dst = out;
    for (const k of keys.slice(0, -1)) dst = (dst[k] ??= {}) as Messages;
    dst[keys.at(-1)!] = src;
  }
  return out;
}

/** Namespaces every client component may need (form errors, the language switcher). */
export const BASE_NAMESPACES = ["errors", "languages"] as const;
