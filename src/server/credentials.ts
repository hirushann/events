import "server-only";
import { CredentialsSignin } from "next-auth";
import { credentialsSchema } from "@/lib/auth-schemas";
import { db } from "./db";
import { ipFromHeaders, rateLimit } from "./rate-limit";
import { checkUserPassword } from "./user-password";

/** Wrong email or password (one message for both, so it doesn't reveal which emails have accounts). */
export class InvalidLogin extends CredentialsSignin {
  code = "invalid_credentials";
}
/** Right password, but a platform admin has disabled the account. Only said once the password is right. */
export class Disabled extends CredentialsSignin {
  code = "account_disabled";
}
export class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

// 10 attempts per 10 minutes per email, and 30 per IP (several people behind one wedding-venue Wi-Fi).
const WINDOW = 10 * 60_000;

/** The Credentials provider's authorize(): the user for a valid email + password, else throws. */
export async function authorizeCredentials(input: unknown, request?: Request) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) throw new InvalidLogin();
  const { email, password } = parsed.data;
  if (!rateLimit(`login:email:${email}`, 10, WINDOW) || !rateLimit(`login:ip:${ipFromHeaders(request?.headers)}`, 30, WINDOW)) throw new RateLimited();
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, image: true, passwordHash: true, disabledAt: true } });
  if (!(await checkUserPassword(password, user?.passwordHash))) throw new InvalidLogin();
  if (user!.disabledAt) throw new Disabled();
  return { id: user!.id, name: user!.name, email: user!.email, image: user!.image };
}
