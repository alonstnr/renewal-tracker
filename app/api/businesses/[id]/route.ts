import { NextResponse } from "next/server";
import { businesses, canAccessBusiness } from "@/lib/airtable";
import { requireCtx } from "@/lib/api-auth";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;

    const existing = await businesses.get(params.id);
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!(await canAccessBusiness(existing, ctx)))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json();
    // Never allow ownership reassignment via the API.
    delete body.ownerIds;
    const updated = await businesses.update(params.id, body);
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;

    const existing = await businesses.get(params.id);
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!(await canAccessBusiness(existing, ctx)))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    await businesses.remove(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
