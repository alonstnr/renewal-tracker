import { NextResponse } from "next/server";
import { tasks } from "@/lib/airtable";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body?.title || !Array.isArray(body?.licenseIds) || body.licenseIds.length === 0) {
      return NextResponse.json({ error: "title and licenseIds are required" }, { status: 400 });
    }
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
