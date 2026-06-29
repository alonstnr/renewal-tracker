import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

/**
 * Edge-safe Auth.js config. This file MUST NOT import the Airtable client (or any
 * Node-only code) — it is loaded by middleware.ts, which runs on the Edge runtime.
 * The Airtable user upsert lives in auth.ts (Node) instead.
 */
export const authConfig = {
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  pages: {
    signIn: "/signin",
  },
  callbacks: {
    /** Gate every route except the sign-in page; used by the middleware. */
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const isOnSignin = nextUrl.pathname.startsWith("/signin");
      if (isOnSignin) {
        // Already authenticated visitors shouldn't see the sign-in page.
        if (isLoggedIn) return Response.redirect(new URL("/", nextUrl));
        return true;
      }
      return isLoggedIn;
    },
  },
} satisfies NextAuthConfig;
