import { NextResponse } from "next/server";

import { exportRecruitingSubmissionPacket } from "@/features/recruiting/data";

type RouteContext = {
  params: Promise<{
    submissionId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { submissionId } = await context.params;
  const packet = await exportRecruitingSubmissionPacket(submissionId);

  if (!packet) {
    return NextResponse.json(
      { message: "Submission packet not found." },
      { status: 404 }
    );
  }

  return new NextResponse(packet.content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${packet.filename}.txt"`
    }
  });
}
