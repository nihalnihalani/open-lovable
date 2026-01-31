import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createUploadUrl } from '@/lib/mux/client';

export async function POST(request: NextRequest) {
  try {
    // Verify auth
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Create Mux upload URL
    const { uploadUrl, uploadId } = await createUploadUrl();

    return NextResponse.json({
      success: true,
      uploadUrl,
      uploadId,
    });
  } catch (error: any) {
    console.error('[video/upload-url] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create upload URL' },
      { status: 500 }
    );
  }
}
