import "server-only";
import { CredentialsSignin } from "next-auth";
import { credentialsSchema } from "@/lib/auth-schemas";
import { db } from "./db";
import { rateLimit } from "./rate-limit";
import { checkUserPassword } from "./user-password";

/** Wrong email or password (one message for both, so it doesn't reveal which emails have accounts). */
export class InvalidLogin extends CredentialsSignin {
  code = "invalid_credentials";
}
export class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

// 10 attempts per 10 minutes per email, and 30 per IP (several people behind one wedding-venue Wi-Fi).
const WINDOW = 10 * 60_000;
const ipOf = (req: Request | undefined) => req?.headers.get("x-forwarded-for")?.split(",")[0].trim() || req?.headers.get("x-real-ip") || "unknown";

/** The Credentials provider's authorize(): the user for a valid email + password, else throws. */
export async function authorizeCredentials(input: unknown, request?: Request) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) throw new InvalidLogin();
  const { email, password } = parsed.data;
  if (!rateLimit(`login:email:${email}`, 10, WINDOW) || !rateLimit(`login:ip:${ipOf(request)}`, 30, WINDOW)) throw new RateLimited();
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, image: true, passwordHash: true } });
  if (!(await checkUserPassword(password, user?.passwordHash))) throw new InvalidLogin();
  return { id: user!.id, name: user!.name, email: user!.email, image: user!.image };
}
