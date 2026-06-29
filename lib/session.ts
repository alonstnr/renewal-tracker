import { auth } from "@/auth";
import type { OwnerCtx } from "./airtable";

/**
 * Returns the current user's scoping context, or null when not signed in.
 * Single import point for server components and API route handlers.
 */
export async function getCtx(): Promise<OwnerCtx | null> {
  const session = await auth();
  const email = session?.user?.email;
  const uid = session?.user?.uid;
  if (!email || !uid) return null;
  return { email, role: session.user.role ?? "standard", uid };
}

export function isAdminCtx(ctx: OwnerCtx | null): boolean {
  return ctx?.role === "admin";
}
