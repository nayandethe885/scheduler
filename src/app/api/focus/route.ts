import { NextResponse } from 'next/server';
import * as storage from '@/lib/storage';

export async function GET() {
  try {
    const sessions = await storage.getFocusSessions();
    return NextResponse.json({ success: true, sessions });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load focus sessions';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const session = await storage.createFocusSession({
      mode: body.mode || 'focus',
      durationSeconds: Number(body.durationSeconds) || 1500,
      elapsedSeconds: Number(body.elapsedSeconds) || 0,
      taskId: body.taskId || undefined,
      taskTitle: body.taskTitle || undefined,
      ambientTrack: body.ambientTrack || 'none',
      completed: Boolean(body.completed),
    });
    return NextResponse.json({ success: true, session }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save focus session';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Session ID is required' }, { status: 400 });
    }
    const deleted = await storage.deleteFocusSession(id);
    return NextResponse.json({ success: deleted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete focus session';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
