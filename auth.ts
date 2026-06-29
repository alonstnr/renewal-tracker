import NextAuth from "next-auth";
import type { Role } from "./lib/schema";
import { authConfig } from "./auth.config";

/**
 * Full (Node-runtime) Auth.js setup. The Airtable Users row is upserted on first
 * sign-in inside the `jwt` callback via a lazy import, so the Edge middleware (which
 * imports only auth.config.ts) never pulls in the Airtable SDK.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, account, profile }) {
      // Runs on the initial sign-in (account + profile present). Subsequent requests
      // reuse the token without touching Airtable.
      if (account && profile?.email) {
        const { users } = await import("./lib/airtable");
        const user = await users.upsert({
          email: profile.email,
          name: (profile.name as string | undefined) ?? token.name ?? undefined,
          sub: account.providerAccountId,
        });
        token.uid = user.id;
        token.role = user.role;
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.uid = token.uid as string;
        session.user.role = (token.role as Role) ?? "standard";
        if (token.email) session.user.email = token.email as string;
      }
      return session;
    },
  },
});
