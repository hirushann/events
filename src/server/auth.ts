import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { db } from "./db";
import { sendEmail, simpleHtml } from "./email";

const adapter = PrismaAdapter(db);
// The stock adapter throws when the session row is already gone (expired, revoked, or deleted elsewhere), and Auth.js
// deletes the old session on every sign-in, so a stale cookie would make signing in fail with a server error.
adapter.deleteSession = async (sessionToken) => {
  await db.session.deleteMany({ where: { sessionToken } });
};

// Database sessions (the adapter default) so sessions can be revoked server-side.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  providers: [
    Resend({
      // Auth.js refuses to start the email provider without a key; locally sendEmail just logs the link.
      apiKey: process.env.RESEND_API_KEY ?? (process.env.NODE_ENV === "production" && process.env.EMAIL_LOG_ONLY !== "1" ? undefined : "log-only"),
      from: process.env.EMAIL_FROM,
      // shortcut: English only; the sign-in request doesn't carry the visitor's locale here. Translate when hosts get a stored language.
      async sendVerificationRequest({ identifier, url }) {
        const lines = ["Click the button below to sign in. The link works once and expires in 24 hours.", "If you didn't ask for this, you can ignore this email."];
        await sendEmail({ to: identifier, subject: "Your sign-in link", text: `${lines[0]}\n\n${url}\n\n${lines[1]}`, html: simpleHtml("en", lines, { label: "Sign in", href: url }) });
      },
    }),
    Google, // reads AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET
  ],
  pages: { signIn: "/login", verifyRequest: "/login?sent=1" },
});
