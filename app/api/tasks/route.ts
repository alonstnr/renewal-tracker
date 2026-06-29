import { NextResponse } from "next/server";
import { canAccessLicenseId, tasks } from "@/lib/airtable";
import { requireCtx } from "@/lib/api-auth";

export async function POST(request: Request) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;

    const body = await request.json();
    if (!body?.title || !Array.isArray(body?.licenseIds) || body.licenseIds.length === 0) {
      return NextResponse.json({ error: "title and licenseIds are required" }, { status: 400 });
    }

    // A task can only be attached to a license the caller owns.
    const checks = await Promise.all(
      body.licenseIds.map((id: string) => canAccessLicenseId(id, ctx))
    );
    if (checks.some((ok) => !ok))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const created = await tasks.create({
      title: body.title,
      licenseIds: body.licenseIds,
      dueDate: body.dueDate,
      done: body.done ?? false,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
