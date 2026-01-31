'use client';

import { useState, useRef, useCallback } from 'react';
import { appConfig } from '@/config/app.config';

interface VideoUploadProps {
  onUploadComplete: (data: {
    uploadId: string;
    muxAssetId: string;
    playbackId: string;
    duration: number;
  }) => void;
  onError: (error: string) => void;
}

export default function VideoUpload({ onUploadComplete, onError }: VideoUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [status, setStatus] = useState<string>('');
  const [playbackId, setPlaybackId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    const config = appConfig.video;
    if (!config.allowedMimeTypes.includes(file.type)) {
      return `Unsupported format. Use MP4, WebM, or MOV.`;
    }
    if (file.size > config.maxFileSizeBytes) {
      return `File too large. Maximum ${config.maxFileSizeBytes / (1024 * 1024)}MB.`;
    }
    return null;
  };

  const uploadVideo = async (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      onError(validationError);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setStatus('Getting upload URL...');

    try {
      // Step 1: Get Mux direct upload URL from our API
      const urlRes = await fetch('/api/video/upload-url', { method: 'POST' });
      const urlData = await urlRes.json();
      if (!urlData.success) throw new Error(urlData.error);

      const { uploadUrl, uploadId } = urlData;

      // Step 2: Upload directly to Mux
      setStatus('Uploading video...');
      const xhr = new XMLHttpRequest();

      await new Promise<void>((resolve, reject) => {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            setUploadProgress(Math.round((e.loaded / e.total) * 100));
          }
        });
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Upload failed with status ${xhr.status}`));
        });
        xhr.addEventListener('error', () => reject(new Error('Upload failed')));
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      // Step 3: Poll for asset ready status
      setStatus('Processing video...');
      setUploadProgress(100);

      let attempts = 0;
      const maxAttempts = 60;
      let assetData: any = null;

      while (attempts < maxAttempts) {
        await new Promise(r => setTimeout(r, 5000));
        attempts++;

        const statusRes = await fetch('/api/video/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uploadId }),
        });
        const statusData = await statusRes.json();

        if (statusData.status === 'ready' && statusData.playbackId) {
          assetData = statusData;
          break;
        } else if (statusData.status === 'errored') {
          throw new Error('Video processing failed');
        }

        setStatus(`Processing video... (${attempts * 5}s)`);
      }

      if (!assetData) {
        throw new Error('Video processing timed out');
      }

      setStatus('Video ready!');
      setPlaybackId(assetData.playbackId);

      onUploadComplete({
        uploadId,
        muxAssetId: assetData.assetId,
        playbackId: assetData.playbackId,
        duration: assetData.duration,
      });
    } catch (error: any) {
      console.error('[VideoUpload] Error:', error);
      onError(error.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadVideo(file);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadVideo(file);
  };

  // Show Mux player preview if video is ready
  if (playbackId) {
    return (
      <div className="w-full rounded-xl overflow-hidden border border-zinc-700">
        <div className="w-full bg-black flex items-center justify-center" style={{ maxHeight: '400px' }}>
          <iframe
            src={`https://stream.mux.com/${playbackId}`}
            style={{ width: '100%', height: '300px', border: 'none' }}
            allowFullScreen
          />
        </div>
        <div className="p-3 bg-zinc-800 text-center">
          <span className="text-sm text-green-400">Video ready for processing</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !uploading && fileInputRef.current?.click()}
        className={`
          w-full p-8 rounded-xl border-2 border-dashed cursor-pointer transition-all
          ${isDragging
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-zinc-700 hover:border-zinc-500 bg-zinc-900/50'
          }
          ${uploading ? 'pointer-events-none opacity-70' : ''}
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={handleFileSelect}
          className="hidden"
        />

        <div className="text-center space-y-3">
          {uploading ? (
            <>
              <div className="w-12 h-12 mx-auto rounded-full border-4 border-zinc-700 border-t-blue-500 animate-spin" />
              <p className="text-white font-medium">{status}</p>
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="w-full max-w-xs mx-auto bg-zinc-800 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
              <p className="text-sm text-zinc-500">{uploadProgress}%</p>
            </>
          ) : (
            <>
              <svg className="w-12 h-12 mx-auto text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
              <p className="text-white font-medium">
                Drop a screen recording here
              </p>
              <p className="text-sm text-zinc-500">
                or click to browse. MP4, WebM, MOV up to 100MB
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
