import { NextRequest, NextResponse } from 'next/server';
import { getUploadUrl } from '@/lib/r2';

export async function POST(req: NextRequest) {
  try {
    const { key, contentType } = await req.json();
    if (!key || !contentType) {
      return NextResponse.json({ error: 'key and contentType required' }, { status: 400 });
    }
    const uploadUrl = await getUploadUrl(key, contentType);
    const publicUrl = `${process.env.NEXT_PUBLIC_CLOUDFLARE_R2_URL}/${key}`;
    return NextResponse.json({ uploadUrl, publicUrl });
  } catch (err) {
    console.error('Upload URL error:', err);
    return NextResponse.json({ error: 'Failed to generate upload URL' }, { status: 500 });
  }
}
