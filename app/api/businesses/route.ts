import { NextResponse } from "next/server";
import { businesses } from "@/lib/airtable";
import { requireCtx } from "@/lib/api-auth";

export async function POST(request: Request) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;

    const body = await request.json();
    if (!body?.name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    const created = await businesses.create({
      name: body.name,
      vertical: body.vertical,
      state: body.state,
      address: body.address,
      contactEmail: body.contactEmail,
      // Ownership is assigned server-side from the session — never trust the client.
      ownerIds: [ctx.uid],
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
