import { NextResponse } from "next/server";
import { canAccessBusinessIds, licenses, requirements } from "@/lib/airtable";
import { requireCtx } from "@/lib/api-auth";
import { addFrequency } from "@/lib/dates";

export async function POST(request: Request) {
  try {
    const ctx = await requireCtx();
    if (ctx instanceof NextResponse) return ctx;

    const body = await request.json();
    if (!Array.isArray(body?.businessIds) || body.businessIds.length === 0) {
      return NextResponse.json({ error: "businessIds is required" }, { status: 400 });
    }

    // The caller may only attach a license to a business they own.
    if (!(await canAccessBusinessIds(body.businessIds, ctx)))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    // When tracking a requirement without an explicit due date, suggest one from
    // its renewal frequency so the license immediately shows up on the dashboard.
    let nextDueDate = body.nextDueDate;
    if (!nextDueDate && Array.isArray(body.requirementIds) && body.requirementIds[0]) {
      const req = await requirements.get(body.requirementIds[0]);
      if (req?.renewalFrequency && req.renewalFrequency !== "None") {
        nextDueDate = addFrequency(new Date().toISOString().slice(0, 10), req.renewalFrequency);
      }
    }

    const created = await licenses.create({
      businessIds: body.businessIds,
      requirementIds: body.requirementIds,
      licenseNumber: body.licenseNumber,
      status: body.status ?? "Pending",
      issueDate: body.issueDate,
      nextDueDate,
      assignedTo: body.assignedTo,
      notes: body.notes,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
