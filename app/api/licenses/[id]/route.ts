import { NextResponse } from "next/server";
import { canAccessLicenseId, licenses } from "@/lib/airtable";
import { requireCtx } from "@/lib/api-auth";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;
    if (!(await canAccessLicenseId(params.id, ctx)))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json();
    const updated = await licenses.update(params.id, body);
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;
    if (!(await canAccessLicenseId(params.id, ctx)))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    await licenses.remove(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
