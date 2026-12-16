import { NextRequest, NextResponse } from "next/server";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "";

export function isAdminAuthValid(request: NextRequest): boolean {
  if (!ADMIN_SECRET) return false;
  const provided = request.headers.get("x-admin-secret");
  return provided === ADMIN_SECRET;
}

export function adminAuthError(): NextResponse {
  return NextResponse.json(
    { error: "Unauthorized. Set the correct admin secret in x-admin-secret header." },
    { status: 401 }
  );
}
