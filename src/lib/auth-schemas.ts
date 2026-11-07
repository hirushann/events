// Email + password sign-in and registration input. Error messages are keys under `login.errors.*`.
import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("invalidEmail").max(191, "invalidEmail"));
// bcrypt only uses the first 72 bytes, so longer passwords would silently match on their prefix.
const password = z
  .string()
  .min(8, "passwordShort")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "passwordLong");

export const credentialsSchema = z.object({ email, password: z.string().min(1, "passwordRequired").max(200, "passwordLong") });

const name = z.string().trim().min(1, "nameRequired").max(80, "nameLong");
const confirmed = (v: { password: string; confirm: string }) => v.password === v.confirm;
const mismatch = { path: ["confirm"], message: "passwordMismatch" };

export const registerSchema = z.object({ name, email, password, confirm: z.string() }).refine(confirmed, mismatch);

// Settings. The current password is checked by the action (only required when the email changes).
export const profileSchema = z.object({ name, email, currentPassword: z.string().max(200, "passwordLong") });
export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "currentPasswordRequired").max(200, "passwordLong"), password, confirm: z.string() })
  .refine(confirmed, mismatch);
export const deleteAccountSchema = z.object({ confirm: z.literal("DELETE", "confirmDelete") });

// Forgot / reset password.
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token: z.string().min(20).max(200), password, confirm: z.string() }).refine(confirmed, mismatch);
