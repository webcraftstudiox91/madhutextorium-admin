import { NextRequest, NextResponse } from 'next/server';
import { deleteFromR2 } from '@/lib/r2';

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json();
    if (!url) return NextResponse.json({ error: 'url required' }, { status: 400 });
    await deleteFromR2(url);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete image error:', err);
    return NextResponse.json({ error: 'Failed to delete image' }, { status: 500 });
  }
}
