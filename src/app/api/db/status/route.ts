import { NextResponse } from 'next/server';
import { getDatabaseStatus } from '@/lib/storage';

export async function GET() {
  try {
    const status = await getDatabaseStatus();
    return NextResponse.json({ success: true, ...status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Database status error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
