import type { z } from "zod";

/** Result of a <form action> Server Action used with useActionState. Error keys are under `login.errors.*`. */
export type FormResult =
  | { ok: true; values?: Record<string, string> }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | null;

export const formText = (formData: FormData, key: string) => String(formData.get(key) ?? "");

/** First issue per top-level field, as a message key. */
export function zodFieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}
