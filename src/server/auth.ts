import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { flag } from "@/lib/flags";
import { db } from "./db";
import { emailLogOnly, sendEmail, simpleHtml } from "./email";
import { authorizeCredentials } from "./credentials";

// Sign-in for the prototype: email + password (Credentials). Magic link and Google stay available behind
// AUTH_EMAIL_LINK_ENABLED / AUTH_GOOGLE_ENABLED (off by default).
//
// Credentials only work with JWT sessions, so sessions are signed cookies (30 days) instead of Session rows.
// They can't be revoked server-side; requireUserId re-checks that the user still exists on every request.

export const emailLinkEnabled = () => flag(process.env.AUTH_EMAIL_LINK_ENABLED);
export const googleEnabled = () => flag(process.env.AUTH_GOOGLE_ENABLED);

const adapter = PrismaAdapter(db);
// The stock adapter throws when the session row is already gone; harmless with JWT sessions but kept for safety.
adapter.deleteSession = async (sessionToken) => {
  await db.session.deleteMany({ where: { sessionToken } });
};

const providers: NextAuthConfig["providers"] = [
  Credentials({
    credentials: { email: { type: "email" }, password: { type: "password" } },
    authorize: authorizeCredentials,
  }),
];

if (emailLinkEnabled()) {
  providers.push(
    Resend({
      // Auth.js refuses to start the email provider without a key; locally sendEmail just logs the link.
      apiKey: process.env.RESEND_API_KEY || (process.env.NODE_ENV === "production" && !emailLogOnly() ? undefined : "log-only"),
      from: process.env.EMAIL_FROM,
      // shortcut: English only; the sign-in request doesn't carry the visitor's locale here. Translate when hosts get a stored language.
      async sendVerificationRequest({ identifier, url }) {
        const lines = ["Click the button below to sign in. The link works once and expires in 24 hours.", "If you didn't ask for this, you can ignore this email."];
        await sendEmail({ to: identifier, subject: "Your sign-in link", text: `${lines[0]}\n\n${url}\n\n${lines[1]}`, html: simpleHtml("en", lines, { label: "Sign in", href: url }) });
      },
    }),
  );
}
if (googleEnabled()) providers.push(Google); // reads AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  providers,
  pages: { signIn: "/login", verifyRequest: "/login?sent=1" },
  callbacks: {
    // At sign-in, stamp the token with the account's session version (see User.sessionVersion).
    async jwt({ token, user }) {
      if (user?.id) {
        const row = await db.user.findUnique({ where: { id: user.id }, select: { sessionVersion: true } });
        token.sv = row?.sessionVersion ?? 0;
      }
      return token;
    },
    // The user id is the token subject; expose it as session.user.id for requireUserId, with the session version.
    session({ session, token }) {
      if (token.sub && session.user) session.user.id = token.sub;
      return Object.assign(session, { sv: typeof token.sv === "number" ? token.sv : 0 });
    },
  },
});
