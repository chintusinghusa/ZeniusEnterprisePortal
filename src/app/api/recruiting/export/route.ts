import { NextResponse } from "next/server";

import { exportRecruitingCsv } from "@/features/recruiting/data";
import { getPortalUserContext } from "@/features/rbac/server";

export async function GET(request: Request) {
  const userContext = await getPortalUserContext();

  if (!userContext.capabilities.includes("recruiting.view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const requestedKind = searchParams.get("kind") ?? "jobs";
  const kind =
    requestedKind === "candidates" ||
    requestedKind === "applications" ||
    requestedKind === "submissions"
      ? requestedKind
      : "jobs";
  const csv = await exportRecruitingCsv(kind);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="zenius-${kind}.csv"`
    }
  });
}
