import { NextResponse } from "next/server";
import { getCtx } from "./session";
import type { OwnerCtx } from "./airtable";

/**
 * Helpers for API route handlers. Each returns either the auth context or a
 * Response to short-circuit with. Usage:
 *
 *   const ctx = await requireCtx();
 *   if (ctx instanceof NextResponse) return ctx;
 */
export async function requireCtx(): Promise<OwnerCtx | NextResponse> {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return ctx;
}

export async function requireAdmin(): Promise<OwnerCtx | NextResponse> {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (ctx.role !== "admin")
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  return ctx;
}
