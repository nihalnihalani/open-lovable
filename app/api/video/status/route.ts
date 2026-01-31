import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAssetFromUpload, getAsset } from '@/lib/mux/client';

export async function POST(request: NextRequest) {
  try {
    // Verify auth
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { uploadId, assetId } = await request.json();

    if (!uploadId && !assetId) {
      return NextResponse.json(
        { error: 'Either uploadId or assetId is required' },
        { status: 400 }
      );
    }

    let result;
    if (assetId) {
      result = await getAsset(assetId);
    } else {
      result = await getAssetFromUpload(uploadId);
    }

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error('[video/status] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to check status' },
      { status: 500 }
    );
  }
}
