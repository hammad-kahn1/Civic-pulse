import { createClient } from "@/lib/supabase/server";

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value: string | null) {
  if (value === null) return true;
  if (!isoDate.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to view community analytics." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });

  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  const category = params.get("category");
  const area = params.get("area");
  const priority = params.get("priority");
  const status = params.get("status");
  if (!validDate(from) || !validDate(to) || (from && to && from > to)) {
    return Response.json({ error: "Choose a valid date range." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  if (from) {
    const endDate = to ?? new Date().toISOString().slice(0, 10);
    const days = (Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86_400_000;
    if (days > 3660) return Response.json({ error: "Choose a date range of ten years or less." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  if ((category?.length ?? 0) > 100 || (area?.length ?? 0) > 160 || (priority?.length ?? 0) > 50 || (status?.length ?? 0) > 60) {
    return Response.json({ error: "One or more analytics filters are too long." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }

  const { data, error } = await supabase.rpc("get_urbix_report_analytics", {
    p_from: from,
    p_to: to,
    p_category: category,
    p_area: area,
    p_priority: priority,
    p_status: status,
  });
  if (error) return Response.json({ error: "Analytics are temporarily unavailable. Confirm the URBIX analytics migration has been applied." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  return Response.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
}
