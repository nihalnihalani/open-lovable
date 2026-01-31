import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhook } from '@/lib/mux/client';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const headers = request.headers;

    // Verify webhook signature
    let event: any;
    try {
      event = verifyWebhook(rawBody, headers);
    } catch (err) {
      console.error('[video/webhooks] Signature verification failed:', err);
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    console.log('[video/webhooks] Event received:', event.type, event.data?.id);

    const supabase = createAdminClient();

    switch (event.type) {
      case 'video.asset.ready': {
        const assetId = event.data.id;
        const playbackId = event.data.playback_ids?.[0]?.id;
        const duration = event.data.duration;

        // Update any project that references this asset
        const { error } = await supabase
          .from('projects')
          .update({
            status: 'processing',
            source_video_mux_playback_id: playbackId,
            source_video_duration_seconds: duration,
          })
          .eq('source_video_mux_asset_id', assetId);

        if (error) {
          console.error('[video/webhooks] Failed to update project:', error);
        } else {
          console.log(`[video/webhooks] Asset ${assetId} ready. Playback ID: ${playbackId}, Duration: ${duration}s`);
        }
        break;
      }

      case 'video.asset.errored': {
        const assetId = event.data.id;
        const errorMessage = event.data.errors?.messages?.join(', ') || 'Video processing failed';

        const { error } = await supabase
          .from('projects')
          .update({
            status: 'error',
          })
          .eq('source_video_mux_asset_id', assetId);

        if (error) {
          console.error('[video/webhooks] Failed to update project:', error);
        }
        break;
      }

      case 'video.upload.asset_created': {
        const uploadId = event.data.id;
        const assetId = event.data.asset_id;
        console.log(`[video/webhooks] Upload ${uploadId} created asset ${assetId}`);
        break;
      }

      default:
        console.log(`[video/webhooks] Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('[video/webhooks] Error:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
