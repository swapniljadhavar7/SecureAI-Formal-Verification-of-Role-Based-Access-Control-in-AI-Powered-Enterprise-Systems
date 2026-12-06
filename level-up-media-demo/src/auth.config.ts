import type { NextAuthConfig } from "next-auth";
import { prisma } from "@/lib/prisma";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  // Namespaced so this app's session cookie can't collide with another
  // NextAuth project's default "authjs.session-token" cookie on localhost.
  cookies: {
    sessionToken: {
      name: "vanguard-media.session-token",
    },
  },
  providers: [],
  callbacks: {
    // A suspended account can't sign in. Accounts are only created by the
    // seed script: there is no sign-up.
    signIn: async ({ user }) => {
      const email = user.email?.toLowerCase();
      if (!email) return false;
      const dbUser = await prisma.user.findUnique({
        where: { email },
        select: { suspendedAt: true },
      });
      return !!dbUser && !dbUser.suspendedAt;
    },
    // `user` is only present on a fresh sign-in. The role is read from the
    // database then and carried in the JWT, which is what proxy.ts checks.
    jwt: async ({ token, user }) => {
      if (user?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email.toLowerCase() },
          select: { id: true, role: true },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role === "ADMIN" ? "ADMIN" : "CREATOR";
        }
      }
      return token;
    },
    session: ({ session, token }) => {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role === "ADMIN" ? "ADMIN" : "CREATOR";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
