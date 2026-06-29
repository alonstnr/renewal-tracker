import { NextResponse } from "next/server";
import { requirements } from "@/lib/airtable";
import { requireAdmin } from "@/lib/api-auth";

export async function POST(request: Request) {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;

    const body = await request.json();
    if (!body?.name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    const created = await requirements.create({
      name: body.name,
      category: body.category,
      jurisdictionIds: body.jurisdictionIds,
      appliesToVertical: body.appliesToVertical,
      renewalFrequency: body.renewalFrequency,
      typicalFee: body.typicalFee,
      leadTimeDays: body.leadTimeDays,
      description: body.description,
      sourceUrl: body.sourceUrl,
      lastVerified: body.lastVerified,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
