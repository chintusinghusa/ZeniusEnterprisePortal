import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: ["/portal/:path*"]
};

export function middleware(_request: NextRequest) {
  return NextResponse.next();
}
