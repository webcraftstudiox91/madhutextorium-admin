import { NextRequest, NextResponse } from "next/server";
import { saveAsDefault } from "@/lib/r2";

const VALID_KEYS: Record<string, string> = {
  "hero-dark-desktop":  "images/hero.png",
  "hero-dark-mobile":   "images/hero-mobile.png",
  "hero-light-desktop": "images/hero-light.png",
  "hero-light-mobile":  "images/hero-light-mobile.png",
};

/**
 * POST /api/save-default-hero
 * Body: { slotId: string }  — saves current active image as the permanent default
 *
 * Copies images/<name> → images/defaults/<name>.
 * Only needed the first time (or whenever the owner wants to update the default).
 */
export async function POST(req: NextRequest) {
  try {
    const { slotId } = await req.json();
    const activeKey = VALID_KEYS[slotId];
    if (!activeKey) {
      return NextResponse.json({ error: "Invalid slotId" }, { status: 400 });
    }
    const defaultKey = await saveAsDefault(activeKey);
    return NextResponse.json({ ok: true, defaultKey });
  } catch (err) {
    console.error("Save default error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Save failed" },
      { status: 500 }
    );
  }
}
