import Mux from '@mux/mux-node';

// Mux client - auto-reads MUX_TOKEN_ID and MUX_TOKEN_SECRET from env
const mux = new Mux();

/**
 * Create a direct upload URL for browser-side video upload.
 * The browser PUTs the file directly to Mux (no server relay needed).
 */
export async function createUploadUrl(): Promise<{
  uploadUrl: string;
  uploadId: string;
}> {
  const upload = await mux.video.uploads.create({
    new_asset_settings: {
      playback_policies: ['public'],
      video_quality: 'basic',
    },
    cors_origin: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    timeout: 3600,
  });

  return {
    uploadUrl: upload.url!,
    uploadId: upload.id!,
  };
}

/**
 * Get asset details from an upload ID.
 * Call this after upload completes to get the asset ID and playback ID.
 */
export async function getAssetFromUpload(uploadId: string) {
  const upload = await mux.video.uploads.retrieve(uploadId);

  if (upload.asset_id) {
    const asset = await mux.video.assets.retrieve(upload.asset_id);
    return {
      assetId: asset.id,
      status: asset.status,
      playbackId: asset.playback_ids?.[0]?.id || null,
      duration: asset.duration || null,
      aspectRatio: asset.aspect_ratio || null,
      maxWidth: asset.tracks?.find(t => t.type === 'video')?.max_width || null,
      maxHeight: asset.tracks?.find(t => t.type === 'video')?.max_height || null,
    };
  }

  return {
    assetId: null,
    status: upload.status,
    playbackId: null,
    duration: null,
    aspectRatio: null,
    maxWidth: null,
    maxHeight: null,
  };
}

/**
 * Get asset details directly by asset ID.
 */
export async function getAsset(assetId: string) {
  const asset = await mux.video.assets.retrieve(assetId);
  return {
    assetId: asset.id,
    status: asset.status,
    playbackId: asset.playback_ids?.[0]?.id || null,
    duration: asset.duration || null,
    aspectRatio: asset.aspect_ratio || null,
  };
}

/**
 * Generate a thumbnail URL for a specific timestamp.
 */
export function getThumbnailUrl(
  playbackId: string,
  time: number,
  width: number = 1280,
  format: 'jpg' | 'png' | 'webp' = 'jpg'
): string {
  return `https://image.mux.com/${playbackId}/thumbnail.${format}?time=${time}&width=${width}&fit_mode=preserve`;
}

/**
 * Generate a storyboard URL (grid of thumbnails at regular intervals).
 */
export function getStoryboardUrl(playbackId: string): string {
  return `https://image.mux.com/${playbackId}/storyboard.json`;
}

/**
 * Generate an animated GIF URL for a time range.
 */
export function getAnimatedGifUrl(
  playbackId: string,
  start: number,
  end: number,
  width: number = 320
): string {
  return `https://image.mux.com/${playbackId}/animated.gif?start=${start}&end=${end}&width=${width}&fps=15`;
}

/**
 * Verify a Mux webhook signature.
 * IMPORTANT: Must use raw body string, NOT parsed JSON.
 */
export function verifyWebhook(rawBody: string, headers: Headers) {
  const muxWithSecret = new Mux({
    webhookSecret: process.env.MUX_WEBHOOK_SECRET,
  });
  return muxWithSecret.webhooks.unwrap(rawBody, headers);
}

export default mux;
