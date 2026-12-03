import { NextRequest, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server-utils";

type RouteContext = {
  params: {
    id: string;
  };
};

export async function GET(request: NextRequest, { params }: RouteContext) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("certificates")
      .select("*")
      .eq("id", params.id)
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Certificate not found" },
      { status: 404 }
    );
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const supabase = createAdminClient();

    // Only these fields may be changed. Never let the request choose columns.
    const allowed = [
      "status",
      "recipient_name",
      "recipient_email",
      "certificate_title",
      "programme_title",
      "expiry_date",
    ];
    const updates: Record<string, unknown> = {};

    for (const key of allowed) {
      if (key in body) updates[key] = body[key];
    }

    if (
      "status" in updates &&
      !["valid", "revoked", "expired"].includes(String(updates.status))
    ) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("certificates")
      .update(updates)
      .eq("id", params.id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update certificate" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const supabase = createAdminClient();

    const { error } = await supabase
      .from("certificates")
      .delete()
      .eq("id", params.id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to delete certificate" },
      { status: 500 }
    );
  }
}