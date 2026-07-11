import { NextRequest, NextResponse } from "next/server";
import { copyInR2 } from "@/lib/r2";

// Valid active keys and their corresponding default keys
const SLOT_MAP: Record<string, { activeKey: string; defaultKey: string }> = {
  "hero-dark-desktop":  { activeKey: "images/hero.png",              defaultKey: "images/defaults/hero.png" },
  "hero-dark-mobile":   { activeKey: "images/hero-mobile.png",        defaultKey: "images/defaults/hero-mobile.png" },
  "hero-light-desktop": { activeKey: "images/hero-light.png",         defaultKey: "images/defaults/hero-light.png" },
  "hero-light-mobile":  { activeKey: "images/hero-light-mobile.png",  defaultKey: "images/defaults/hero-light-mobile.png" },
};

/**
 * POST /api/reset-hero-image
 * Body: { slotId: string }  — pass "all" to reset every slot
 *
 * Copies images/defaults/<name> → images/<name> for the given slot(s).
 * The default images are never deleted — they are permanent references.
 */
export async function POST(req: NextRequest) {
  try {
    const { slotId } = await req.json();

    if (!slotId) {
      return NextResponse.json({ error: "slotId required" }, { status: 400 });
    }

    if (slotId === "all") {
      // Reset every slot in parallel
      await Promise.all(
        Object.values(SLOT_MAP).map(({ defaultKey, activeKey }) =>
          copyInR2(defaultKey, activeKey)
        )
      );
      return NextResponse.json({ ok: true, reset: "all" });
    }

    const slot = SLOT_MAP[slotId];
    if (!slot) {
      return NextResponse.json({ error: "Invalid slotId" }, { status: 400 });
    }

    await copyInR2(slot.defaultKey, slot.activeKey);
    return NextResponse.json({ ok: true, reset: slotId });
  } catch (err) {
    console.error("Reset hero image error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reset failed" },
      { status: 500 }
    );
  }
}
