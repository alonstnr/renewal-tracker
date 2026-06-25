import { NextResponse } from "next/server";
import { businesses } from "@/lib/airtable";

export async function POST(request: Request) {
  try {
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
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
