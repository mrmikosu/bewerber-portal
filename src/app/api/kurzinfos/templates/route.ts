import { NextResponse } from "next/server";
import { KURZINFO_TEMPLATES, PRINT_MODES } from "@/lib/kurzinfo-templates";

export async function GET() {
  return NextResponse.json({
    modes: PRINT_MODES.map((id) => ({
      id,
      label: id === "bw" ? "Schwarzweiß-Drucker" : "Farbdrucker",
    })),
    templates: KURZINFO_TEMPLATES,
  });
}
