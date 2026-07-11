'use client';

import { useState } from 'react';

// Target R2 paths — these match exactly what the main website reads from
const IMAGE_SLOTS = [
  {
    id: 'hero-dark-desktop',
    label: 'Dark Theme — Desktop / Laptop',
    r2Key: 'images/hero.png',
    hint: 'Recommended: 1920x1080px or wider. PNG/JPG.',
    emoji: 'moon',
  },
  {
    id: 'hero-dark-mobile',
    label: 'Dark Theme — Mobile',
    r2Key: 'images/hero-mobile.png',
    hint: 'Recommended: 768x1024px (portrait). PNG/JPG.',
    emoji: 'moon',
  },
  {
    id: 'hero-light-desktop',
    label: 'Light Theme — Desktop / Laptop',
    r2Key: 'images/hero-light.png',
    hint: 'Recommended: 1920x1080px or wider. PNG/JPG.',
    emoji: 'sun',
  },
  {
    id: 'hero-light-mobile',
    label: 'Light Theme — Mobile',
    r2Key: 'images/hero-light-mobile.png',
    hint: 'Recommended: 768x1024px (portrait). PNG/JPG.',
    emoji: 'sun',
  },
];

interface UploadState {
  uploading: boolean;
  status: 'idle' | 'uploading' | 'success' | 'error';
  message: string;
  publicUrl: string;
}

const defaultState = (): UploadState => ({
  uploading: false,
  status: 'idle',
  message: '',
  publicUrl: '',
});

export default function HomeImagePage() {
  const [states, setStates] = useState<Record<string, UploadState>>({
    'hero-dark-desktop':  defaultState(),
    'hero-dark-mobile':   defaultState(),
    'hero-light-desktop': defaultState(),
    'hero-light-mobile':  defaultState(),
  });

  const updateState = (id: string, patch: Partial<UploadState>) => {
    setStates(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const handleUpload = async (id: string, r2Key: string, file: File) => {
    updateState(id, { uploading: true, status: 'uploading', message: 'Uploading...', publicUrl: '' });

    try {
      const res = await fetch('/api/r2-presigned-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folder: '',
          publicId: r2Key,
          contentType: file.type || 'image/png',
        }),
      });

      if (!res.ok) throw new Error('Failed to get upload URL');
      const { uploadUrl, publicUrl } = await res.json();

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'image/png' },
        body: file,
      });

      if (!uploadRes.ok) throw new Error('R2 upload failed');

      updateState(id, {
        uploading: false,
        status: 'success',
        message: 'Image uploaded successfully! The main website will now serve the new image.',
        publicUrl,
      });
    } catch (err) {
      console.error(err);
      updateState(id, {
        uploading: false,
        status: 'error',
        message: `Upload failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        publicUrl: '',
      });
    }
  };

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Home Background Images</h1>
        <p className="page-subtitle">
          Replace the hero background image on the main website homepage.
          Changes take effect immediately after upload.
        </p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h2 className="card-title">How it works</h2>
        </div>
        <div className="card-body">
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.65, margin: 0 }}>
            The main website uses <strong>4 different hero images</strong> depending on the theme (Dark / Light)
            and device type (Desktop / Mobile). Upload the correct image for each slot below.
            Uploaded images replace the existing file in Cloudflare R2 storage.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(440px, 1fr))', gap: 20 }}>
        {IMAGE_SLOTS.map(slot => {
          const state = states[slot.id];
          const emojiChar = slot.emoji === 'sun' ? '☀️' : '🌙';
          return (
            <div key={slot.id} className="card">
              <div className="card-header">
                <h2 className="card-title">{emojiChar} {slot.label}</h2>
              </div>
              <div className="card-body">
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                  {slot.hint}
                </p>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', opacity: 0.7, marginBottom: 18, fontFamily: 'monospace' }}>
                  R2 path: <strong>{slot.r2Key}</strong>
                </p>

                <label
                  htmlFor={`file-${slot.id}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    border: '2px dashed var(--border)',
                    borderRadius: 12,
                    padding: '32px 20px',
                    cursor: state.uploading ? 'not-allowed' : 'pointer',
                    background: state.status === 'success' ? 'rgba(16,185,129,0.06)' : state.status === 'error' ? 'rgba(239,68,68,0.06)' : 'var(--bg-soft)',
                    borderColor: state.status === 'success' ? '#10b981' : state.status === 'error' ? '#ef4444' : undefined,
                    transition: 'all 0.2s',
                    textAlign: 'center',
                    opacity: state.uploading ? 0.7 : 1,
                  }}
                >
                  <span style={{ fontSize: '2rem' }}>
                    {state.uploading ? '⏳' : state.status === 'success' ? '✅' : '📁'}
                  </span>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)' }}>
                    {state.uploading ? 'Uploading...' : 'Click to select image'}
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>PNG, JPG accepted</span>
                </label>
                <input
                  id={`file-${slot.id}`}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  disabled={state.uploading}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(slot.id, slot.r2Key, file);
                    e.target.value = '';
                  }}
                />

                {state.message && (
                  <div style={{
                    marginTop: 14,
                    padding: '10px 14px',
                    borderRadius: 8,
                    fontSize: '0.83rem',
                    background: state.status === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                    color: state.status === 'success' ? '#10b981' : '#ef4444',
                    lineHeight: 1.5,
                  }}>
                    {state.message}
                    {state.publicUrl && (
                      <div style={{ marginTop: 8 }}>
                        <a href={state.publicUrl} target="_blank" rel="noopener noreferrer"
                          style={{ color: '#10b981', textDecoration: 'underline', fontSize: '0.78rem' }}>
                          View uploaded image
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
