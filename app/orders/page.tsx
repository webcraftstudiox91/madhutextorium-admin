'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  garment_type: string;
  fabric_preference: string;
  color_preference: string;
  style_preferences: Record<string, unknown>;
  measurements: Record<string, unknown>;
  photo_front_url: string | null;
  photo_back_url: string | null;
  photo_side_url: string | null;
  special_instructions: string | null;
  created_at: string;
};

async function deleteImage(url: string) {
  await fetch('/api/delete-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
}

export default function OrdersPage() {
  const router = useRouter();
  const supabase = createClient();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [expandedMeasurements, setExpandedMeasurements] = useState<Record<string, boolean>>({});
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login');
    });
    loadOrders();
  }, []);

  async function loadOrders() {
    setLoading(true);
    const { data } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    setOrders(data || []);
    setLoading(false);
  }

  async function handleDeletePhotos(order: Order) {
    if (!confirm(`Delete all 3 body photos for ${order.customer_name}? This cannot be undone.`)) return;
    setMsg('');
    try {
      const urls = [order.photo_front_url, order.photo_back_url, order.photo_side_url].filter(Boolean) as string[];
      await Promise.all(urls.map(deleteImage));
      await supabase.from('orders').update({
        photo_front_url: null,
        photo_back_url: null,
        photo_side_url: null,
      }).eq('id', order.id);
      setMsg(`✅ Photos deleted for ${order.customer_name}`);
      loadOrders();
    } catch {
      setMsg('❌ Failed to delete photos. Try again.');
    }
  }

  async function handleDeleteOrder(order: Order) {
    if (!confirm(`Permanently delete the entire order for ${order.customer_name}?`)) return;
    try {
      // Delete photos from R2 first
      const urls = [order.photo_front_url, order.photo_back_url, order.photo_side_url].filter(Boolean) as string[];
      await Promise.all(urls.map(deleteImage));
      // Delete order from DB
      await supabase.from('orders').delete().eq('id', order.id);
      setMsg(`✅ Order for ${order.customer_name} deleted.`);
      loadOrders();
    } catch {
      setMsg('❌ Failed to delete order.');
    }
  }

  function toggleMeasurements(id: string) {
    setExpandedMeasurements(m => ({ ...m, [id]: !m[id] }));
  }

  const hasPhotos = (o: Order) => o.photo_front_url || o.photo_back_url || o.photo_side_url;

  const handleCopyTailorCard = async (order: Order) => {
    let text = `✂️ *FOR TAILOR*\n`;
    text += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    text += `👔 *Garment:* ${order.garment_type.toUpperCase()}\n\n`;

    if (order.fabric_preference) {
      text += `🧵 *Fabric:* ${order.fabric_preference}\n\n`;
    }

    const stylePrefs = (order.style_preferences || {}) as Record<string, any>;
    if (stylePrefs.addon_shirt_fabric) {
      text += `🧵 *Shirt Fabric:* ${stylePrefs.addon_shirt_fabric}\n\n`;
    }
    if (stylePrefs.addon_kurti_fabric) {
      text += `🧵 *Kurti Fabric:* ${stylePrefs.addon_kurti_fabric}\n\n`;
    }
    if (stylePrefs.addon_pyjama_fabric) {
      text += `🧵 *Pyjama Fabric:* ${stylePrefs.addon_pyjama_fabric}\n\n`;
    }

    if (order.measurements && Object.keys(order.measurements).length > 0) {
      text += `📏 *MEASUREMENTS:*\n━━━━━━━━━━━━━━━━━━━━\n`;
      Object.entries(order.measurements).forEach(([key, val]) => {
        text += `• ${key}: ${val}\n`;
      });
      text += `\n`;
    }

    const photos = [];
    if (order.photo_front_url) photos.push(`• Front View: ${order.photo_front_url}`);
    if (order.photo_back_url)  photos.push(`• Back View: ${order.photo_back_url}`);
    if (order.photo_side_url)  photos.push(`• Side View: ${order.photo_side_url}`);

    if (photos.length > 0) {
      text += `📸 *BODY PHOTOS:*\n━━━━━━━━━━━━━━━━━━━━\n`;
      text += photos.join('\n') + `\n\n`;
    }

    if (order.special_instructions) {
      text += `📝 *SPECIAL INSTRUCTIONS:*\n━━━━━━━━━━━━━━━━━━━━\n${order.special_instructions}\n`;
    }

    try {
      await navigator.clipboard.writeText(text);
      setMsg('✅ Tailor Card copied to clipboard!');
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      console.error('Failed to copy text:', err);
      setMsg('❌ Failed to copy to clipboard. Please retry.');
      setTimeout(() => setMsg(''), 4000);
    }
  };

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Customer Orders</h1>
        <p className="page-subtitle">All customization requests. Delete photos once the deal is closed to free up R2 storage.</p>
      </div>

      {msg && (
        <div className={`alert ${msg.startsWith('✅') ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: 16 }}>
          {msg}
        </div>
      )}

      {loading ? (
        <div className="loading-center"><div className="spinner" /> Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="empty-state" style={{ padding: 80 }}>
          <div className="empty-state-icon">📋</div>
          <div className="empty-state-text">No orders yet. Customer orders will appear here once submitted.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {orders.map(order => (
            <div key={order.id} className="order-card">
              {/* Header */}
              <div className="order-header">
                <div>
                  <div className="order-name">{order.customer_name || 'Unknown Customer'}</div>
                  <div className="order-meta">
                    <span>📱 {order.customer_phone || '—'}</span>
                    <span>🕐 {new Date(order.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                  <span className="badge badge-purple">{order.garment_type}</span>
                  {hasPhotos(order) && <span className="badge badge-yellow">📸 Has Photos</span>}
                </div>
              </div>

              {/* Order Details */}
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                {order.fabric_preference && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)',
                    border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                    padding: '4px 10px', fontSize: '0.8rem', color: 'var(--text-dim)'
                  }}>
                    {order.fabric_preference.startsWith('http') ? (
                      <>
                        <img
                          src={order.fabric_preference}
                          alt="Selected Fabric"
                          style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover', border: '1px solid var(--border)', cursor: 'zoom-in' }}
                          onClick={() => setLightboxImg(order.fabric_preference)}
                        />
                        <span>🧵 <strong>Fabric:</strong> Swatch</span>
                      </>
                    ) : (
                      <span>🧵 <strong>Fabric:</strong> {order.fabric_preference}</span>
                    )}
                  </div>
                )}
                {(() => {
                  const stylePrefs = (order.style_preferences || {}) as Record<string, any>;
                  const addOnShirtFabric = stylePrefs.addon_shirt_fabric;
                  const addOnKurtiFabric = stylePrefs.addon_kurti_fabric;
                  const addOnPyjamaFabric = stylePrefs.addon_pyjama_fabric;

                  if (!addOnShirtFabric && !addOnKurtiFabric && !addOnPyjamaFabric) return null;

                  return (
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', width: '100%', marginTop: 4, marginBottom: 4 }}>
                      {addOnShirtFabric && (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)',
                          border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                          padding: '4px 10px', fontSize: '0.8rem', color: 'var(--text-dim)'
                        }}>
                          {String(addOnShirtFabric).startsWith('http') ? (
                            <>
                              <img
                                src={String(addOnShirtFabric)}
                                alt="Shirt Fabric"
                                style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover', border: '1px solid var(--border)', cursor: 'zoom-in' }}
                                onClick={() => setLightboxImg(String(addOnShirtFabric))}
                              />
                              <span>🧵 <strong>Shirt Fabric:</strong> Swatch</span>
                            </>
                          ) : (
                            <span>🧵 <strong>Shirt Fabric:</strong> {String(addOnShirtFabric)}</span>
                          )}
                        </div>
                      )}
                      {addOnKurtiFabric && (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)',
                          border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                          padding: '4px 10px', fontSize: '0.8rem', color: 'var(--text-dim)'
                        }}>
                          {String(addOnKurtiFabric).startsWith('http') ? (
                            <>
                              <img
                                src={String(addOnKurtiFabric)}
                                alt="Kurti Fabric"
                                style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover', border: '1px solid var(--border)', cursor: 'zoom-in' }}
                                onClick={() => setLightboxImg(String(addOnKurtiFabric))}
                              />
                              <span>🧵 <strong>Kurti Fabric:</strong> Swatch</span>
                            </>
                          ) : (
                            <span>🧵 <strong>Kurti Fabric:</strong> {String(addOnKurtiFabric)}</span>
                          )}
                        </div>
                      )}
                      {addOnPyjamaFabric && (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)',
                          border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                          padding: '4px 10px', fontSize: '0.8rem', color: 'var(--text-dim)'
                        }}>
                          {String(addOnPyjamaFabric).startsWith('http') ? (
                            <>
                              <img
                                src={String(addOnPyjamaFabric)}
                                alt="Pyjama Fabric"
                                style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover', border: '1px solid var(--border)', cursor: 'zoom-in' }}
                                onClick={() => setLightboxImg(String(addOnPyjamaFabric))}
                              />
                              <span>🧵 <strong>Pyjama Fabric:</strong> Swatch</span>
                            </>
                          ) : (
                            <span>🧵 <strong>Pyjama Fabric:</strong> {String(addOnPyjamaFabric)}</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {order.color_preference && (
                  <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '6px 12px', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                    🎨 <strong>Colour:</strong> {order.color_preference}
                  </div>
                )}
                {order.special_instructions && (
                  <div style={{ background: 'var(--warning-bg)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 'var(--radius-sm)', padding: '6px 12px', fontSize: '0.8rem', color: 'var(--warning)', width: '100%' }}>
                    📝 {order.special_instructions}
                  </div>
                )}
              </div>

              {/* Body Photos */}
              {hasPhotos(order) && (
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Body Photos</div>
                  <div className="order-photos">
                    {[
                      { url: order.photo_front_url, label: 'Front' },
                      { url: order.photo_back_url, label: 'Back' },
                      { url: order.photo_side_url, label: 'Side' },
                    ].map(({ url, label }) => url ? (
                      <div key={label} className="order-photo">
                        <img
                          src={url}
                          alt={label}
                          style={{ cursor: 'zoom-in' }}
                          onClick={() => setLightboxImg(url)}
                        />
                        <div className="order-photo-label">{label}</div>
                      </div>
                    ) : (
                      <div key={label} className="order-photo" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.7rem', flexDirection: 'column', gap: 4 }}>
                        <span>❌</span><span>{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Measurements toggle */}
              {order.measurements && Object.keys(order.measurements).length > 0 && (
                <div>
                  <button className="btn btn-outline btn-sm" onClick={() => toggleMeasurements(order.id)}>
                    📐 {expandedMeasurements[order.id] ? 'Hide' : 'Show'} Measurements
                  </button>
                  {expandedMeasurements[order.id] && (
                    <div className="measurements-collapse" style={{ marginTop: 8 }}>
                      {Object.entries(order.measurements).map(([k, v]) => (
                        <div key={k}><strong style={{ color: 'var(--accent)' }}>{k}:</strong> {String(v)}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="order-actions">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => handleCopyTailorCard(order)}
                  style={{ marginRight: 'auto' }}
                >
                  ✂️ Copy Tailor Card
                </button>
                {hasPhotos(order) && (
                  <button
                    id={`delete-photos-${order.id}`}
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeletePhotos(order)}
                  >
                    🗑️ Delete Photos (Deal Closed)
                  </button>
                )}
                <button
                  id={`delete-order-${order.id}`}
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeleteOrder(order)}
                  style={{ opacity: 0.7 }}
                >
                  ❌ Delete Entire Order
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxImg && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
            zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'zoom-out', backdropFilter: 'blur(4px)'
          }}
          onClick={() => setLightboxImg(null)}
        >
          <button
            style={{
              position: 'absolute', top: 20, right: 20, background: 'none', border: 'none',
              color: '#fff', fontSize: '2.5rem', cursor: 'pointer', outline: 'none'
            }}
            onClick={(e) => { e.stopPropagation(); setLightboxImg(null); }}
          >
            ✕
          </button>
          <img
            src={lightboxImg}
            alt="Enlarged view"
            style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', borderRadius: '8px', cursor: 'default' }}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
