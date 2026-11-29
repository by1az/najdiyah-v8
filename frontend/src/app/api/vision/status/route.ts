import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Tells the browser whether the vision engine (all 8 damage classes) is configured. */
export async function GET() {
  return NextResponse.json({ enabled: !!process.env.ANTHROPIC_API_KEY });
}
