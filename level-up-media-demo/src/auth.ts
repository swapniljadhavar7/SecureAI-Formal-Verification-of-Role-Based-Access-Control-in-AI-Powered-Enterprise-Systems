import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/password";
import { authConfig } from "@/auth.config";

/**
 * A dummy hash to compare against when the email doesn't exist.
 *
 * Without it, an unknown email returns in microseconds and a known one
 * takes however long bcrypt takes -- which is a working answer to "does
 * this person have an account here", readable off a stopwatch. Comparing
 * against a real hash regardless keeps both paths the same length.
 * Measured at 299ms against 296ms, which is noise.
 */
const ABSENT_USER_HASH = "$2b$12$EkxQ7pkMABM8SwFs6h.V1eo7c0VzW7OYrMhh/A0Kl1lW7gmke3gIy";

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      /**
       * Returning null is the only way to say no here, so every refusal
       * looks identical from the outside -- wrong password or no such
       * account.
       */
      authorize: async (raw) => {
        const email = typeof raw?.email === "string" ? normalizeEmail(raw.email) : "";
        const password = typeof raw?.password === "string" ? raw.password : "";
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, email: true, displayName: true, passwordHash: true },
        });

        const ok = await bcrypt.compare(password, user?.passwordHash ?? ABSENT_USER_HASH);
        if (!ok || !user?.passwordHash) return null;

        return { id: user.id, email: user.email, name: user.displayName };
      },
    }),
  ],
});
