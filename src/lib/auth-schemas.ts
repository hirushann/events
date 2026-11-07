// Email + password sign-in and registration input. Error messages are keys under `login.errors.*`.
import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("invalidEmail").max(191, "invalidEmail"));
// bcrypt only uses the first 72 bytes, so longer passwords would silently match on their prefix.
const password = z
  .string()
  .min(8, "passwordShort")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "passwordLong");

export const credentialsSchema = z.object({ email, password: z.string().min(1, "passwordRequired").max(200, "passwordLong") });

export const registerSchema = z
  .object({ name: z.string().trim().min(1, "nameRequired").max(80, "nameLong"), email, password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "passwordMismatch" });

/** Env flags for the optional sign-in methods: "1" or "true" turns them on. */
export const flag = (value: string | undefined) => ["1", "true"].includes((value ?? "").toLowerCase());
