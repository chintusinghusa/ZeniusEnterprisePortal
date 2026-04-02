import { NextResponse } from "next/server";

import { connectorRegistry, featureRegistry } from "@/features/registry";

export async function GET() {
  return NextResponse.json({
    features: featureRegistry,
    connectors: connectorRegistry
  });
}
