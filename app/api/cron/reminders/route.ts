import { NextResponse } from "next/server";
import { cronAuthorized, deliverDueReminders } from "@/lib/reminders";

async function handle(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await deliverDueReminders();
  return NextResponse.json(result);
}

export function GET(request: Request) {
  return handle(request);
}

export function POST(request: Request) {
  return handle(request);
}
