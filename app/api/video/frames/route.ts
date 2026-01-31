import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getThumbnailUrl } from '@/lib/mux/client';

export async function POST(request: NextRequest) {
  try {
    // Verify auth
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { playbackId, timestamps, width = 1280 } = await request.json();

    if (!playbackId || !timestamps || !Array.isArray(timestamps)) {
      return NextResponse.json(
        { error: 'playbackId and timestamps[] required' },
        { status: 400 }
      );
    }

    const frames = timestamps.map((time: number, index: number) => ({
      index,
      timestampSeconds: time,
      url: getThumbnailUrl(playbackId, time, width),
    }));

    return NextResponse.json({
      success: true,
      frames,
      playbackId,
      totalFrames: frames.length,
    });
  } catch (error: any) {
    console.error('[video/frames] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to extract frames' },
      { status: 500 }
    );
  }
}
