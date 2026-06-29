import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Edge-safe auth: uses only auth.config (no Airtable). The `authorized` callback
// redirects unauthenticated visitors to /signin.
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  // Protect pages only. All /api/* routes self-enforce (requireCtx/requireAdmin) so
  // they can return clean 401/403 JSON instead of a redirect. Also skip Next internals
  // and static assets.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
