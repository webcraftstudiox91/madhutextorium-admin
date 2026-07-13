'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

import { compressImage } from '@/lib/compressImage';

const CATEGORIES_LIST = ['Suits','Shirts','Pants','Modi Coat','Jodhpuri','Sherwani','Blazers','Kurta'];

type Product = {
  id: string; name: string; category: string;
  is_top_seller: boolean; image?: string; image_fav?: string;
  sketch_image?: string; description?: string;
};

type SwatchItem = {
  id: string; image: string; name: string; is_visible: boolean;
};

type UploadField = 'image' | 'image_fav' | 'sketch_image';

// ── Helpers ───────────────────────────────────────────────────────────────────
async function uploadToR2(file: File, folder: string): Promise<string> {
  // Compress image client-side to WebP (< 200KB) before uploading to save storage & bandwidth
  const optimizedFile = await compressImage(file);
  const key = `images/${folder}/${Date.now()}-${optimizedFile.name.replace(/\s+/g, '-')}`;
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, contentType: optimizedFile.type }),
  });
  const { uploadUrl, publicUrl } = await res.json();
  await fetch(uploadUrl, { method: 'PUT', body: optimizedFile, headers: { 'Content-Type': optimizedFile.type } });
  return publicUrl;
}

async function deleteImageFromR2(url: string) {
  await fetch('/api/delete-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
}

// ── Single image picker ───────────────────────────────────────────────────────
function SingleImagePicker({ label, value, onPick, uploading, inputId, onZoom }: {
  label: string; value: string; onPick: (f: File) => void;
  uploading: boolean; inputId: string; onZoom: (url: string) => void;
}) {
  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {value ? (
          <img src={value} alt={label}
            style={{ height: 72, width: 72, objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', flexShrink: 0, cursor: 'zoom-in' }}
            onClick={() => onZoom(value)}
          />
        ) : (
          <div style={{ height: 72, width: 72, borderRadius: 'var(--radius-sm)', border: '1px dashed var(--border)', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.7rem', flexShrink: 0 }}>No image</div>
        )}
        <div>
          <input type="file" accept="image/*" style={{ display: 'none' }} id={inputId}
            onChange={e => e.target.files?.[0] && onPick(e.target.files[0])} />
          <label htmlFor={inputId} className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
            {uploading ? <><div className="spinner" style={{ width: 13, height: 13 }} /> Uploading…</> : '📁 Choose'}
          </label>
        </div>
      </div>
    </div>
  );
}

// ── Swatch grid with per-item toggle + delete ─────────────────────────────────
function SwatchGrid({
  existing, queued, onToggleVisible, onDeleteExisting, onAddFiles, onRemoveQueued, uploading, onZoom
}: {
  existing: SwatchItem[];
  queued: { file: File; preview: string }[];
  onToggleVisible: (swatch: SwatchItem) => void;
  onDeleteExisting: (swatch: SwatchItem) => void;
  onAddFiles: (files: FileList) => void;
  onRemoveQueued: (index: number) => void;
  uploading: boolean;
  onZoom: (url: string) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Existing swatches from DB */}
      {existing.length > 0 && (
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Uploaded Swatches ({existing.length})</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 10 }}>
            {existing.map(sw => (
              <div key={sw.id} style={{
                position: 'relative',
                aspectRatio: '1',
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                border: `2px solid ${sw.is_visible ? 'var(--border)' : 'rgba(239,68,68,0.3)'}`,
                background: 'var(--bg)',
                transition: 'all 0.2s',
              }}>
                <img src={sw.image} alt="Swatch"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: sw.is_visible ? 1 : 0.35, cursor: 'zoom-in' }}
                  onClick={() => onZoom(sw.image)}
                />
                
                {/* Visibility indicator toggle overlay */}
                <button
                  onClick={() => onToggleVisible(sw)}
                  style={{
                    position: 'absolute', bottom: 4, left: 4,
                    width: 24, height: 24, borderRadius: '50%',
                    background: sw.is_visible ? 'var(--success-bg)' : 'var(--danger-bg)',
                    color: sw.is_visible ? 'var(--success)' : 'var(--danger)',
                    border: '1px solid var(--border)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem'
                  }}
                  title={sw.is_visible ? 'Hide swatch' : 'Show swatch'}
                >
                  {sw.is_visible ? '👁' : '🚫'}
                </button>

                {/* Delete button overlay */}
                <button
                  onClick={() => onDeleteExisting(sw)}
                  style={{
                    position: 'absolute', bottom: 4, right: 4,
                    width: 24, height: 24, borderRadius: '50%',
                    background: 'var(--danger-bg)',
                    color: 'var(--danger)',
                    border: '1px solid var(--border)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem'
                  }}
                  title="Delete permanently"
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Queued (pending upload) */}
      {queued.length > 0 && (
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 600, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em' }}>⏳ Queued for upload on Save ({queued.length})</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 10 }}>
            {queued.map((q, i) => (
              <div key={i} style={{ position: 'relative', aspectRatio: '1', borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px dashed var(--accent)', background: 'var(--bg)' }}>
                <img src={q.preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in' }}
                  onClick={() => onZoom(q.preview)}
                />
                <button onClick={() => onRemoveQueued(i)}
                  style={{
                    position: 'absolute', top: 4, right: 4,
                    width: 20, height: 20, borderRadius: '50%',
                    background: 'var(--danger)', color: '#fff',
                    border: 'none', cursor: 'pointer', fontSize: 10,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                  title="Remove from queue"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add more button */}
      <div>
        <input type="file" accept="image/*" multiple style={{ display: 'none' }} id="pick-swatches"
          onChange={e => e.target.files && onAddFiles(e.target.files)} />
        <label htmlFor="pick-swatches" className="btn btn-outline btn-sm" style={{ cursor: 'pointer', width: '100%', justifyContent: 'center', padding: '12px' }}>
          {uploading
            ? <><div className="spinner" style={{ width: 13, height: 13 }} /> Uploading…</>
            : '📁 Add Swatch Images (Select Multiple)'}
        </label>
      </div>

      {existing.length === 0 && queued.length === 0 && (
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '8px 0' }}>
          No fabric swatches yet. Click "Add Swatch Images" to upload.
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
export default function ProductsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [products, setProducts]       = useState<Product[]>([]);
  const [loading, setLoading]         = useState(true);
  const [showModal, setShowModal]     = useState(false);
  const [saving, setSaving]           = useState(false);
  const [msg, setMsg]                 = useState('');
  const [editProduct, setEditProduct] = useState<Product | null>(null);

  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '', category: 'Suits', description: '', is_top_seller: false,
    image: '', image_fav: '', sketch_image: '',
  });

  const [imgUploading, setImgUploading] = useState<Record<UploadField, boolean>>({
    image: false, image_fav: false, sketch_image: false,
  });

  // Swatches
  const [swatchItems, setSwatchItems]     = useState<SwatchItem[]>([]);
  const [swatchQueue, setSwatchQueue]     = useState<{ file: File; preview: string }[]>([]);
  const [swatchUploading, setSwatchUploading] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login');
    });
    loadProducts();
  }, []);

  async function loadProducts() {
    setLoading(true);
    const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false });
    setProducts(data || []);
    setLoading(false);
  }

  function openAdd() {
    setEditProduct(null);
    setForm({ name: '', category: 'Suits', description: '', is_top_seller: false, image: '', image_fav: '', sketch_image: '' });
    setSwatchItems([]); setSwatchQueue([]);
    setShowModal(true);
  }

  async function openEdit(p: Product) {
    setEditProduct(p);
    setForm({ name: p.name, category: p.category, description: p.description || '', is_top_seller: p.is_top_seller, image: p.image || '', image_fav: p.image_fav || '', sketch_image: p.sketch_image || '' });
    setSwatchQueue([]);
    
    // Fetch product IDs in the same category
    const { data: catProducts } = await supabase.from('products').select('id').eq('category', p.category);
    const catIds = (catProducts || []).map(cp => cp.id);
    
    // Fetch fabric swatches from all products belonging to this category
    const { data } = await supabase.from('fabric_swatches').select('*').in('product_id', catIds);
    
    // Deduplicate by swatch image URL
    const swatchMap = new Map();
    (data || []).forEach(sw => {
      swatchMap.set(sw.image.trim().toLowerCase(), sw);
    });
    
    setSwatchItems(Array.from(swatchMap.values()));
    setShowModal(true);
  }

  async function handleSingleImage(field: UploadField, file: File) {
    setImgUploading(u => ({ ...u, [field]: true }));
    try {
      const url = await uploadToR2(file, `real/${form.category.toLowerCase().replace(/\s+/g, '-')}`);
      setForm(f => ({ ...f, [field]: url }));
    } finally {
      setImgUploading(u => ({ ...u, [field]: false }));
    }
  }

  // ── Swatch: toggle visibility (DB only, no R2 change) ─────────────────────
  async function handleToggleSwatch(sw: SwatchItem) {
    const newVal = !sw.is_visible;
    await supabase.from('fabric_swatches').update({ is_visible: newVal }).eq('id', sw.id);
    setSwatchItems(items => items.map(s => s.id === sw.id ? { ...s, is_visible: newVal } : s));
  }

  // ── Swatch: delete from DB + R2 ───────────────────────────────────────────
  async function handleDeleteSwatch(sw: SwatchItem) {
    if (!confirm(`Permanently delete swatch "${sw.name}"? This removes it from R2 and the database.`)) return;
    await deleteImageFromR2(sw.image);
    await supabase.from('fabric_swatches').delete().eq('id', sw.id);
    setSwatchItems(items => items.filter(s => s.id !== sw.id));
  }

  function queueSwatchFiles(files: FileList) {
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = e => setSwatchQueue(q => [...q, { file, preview: e.target?.result as string }]);
      reader.readAsDataURL(file);
    });
  }

  // ── Save product ──────────────────────────────────────────────────────────
  async function handleSave() {
    if (!form.name) { setMsg('❌ Product name is required.'); return; }
    setSaving(true); setMsg('');
    try {
      const payload = {
        name: form.name, category: form.category,
        description: form.description, is_top_seller: form.is_top_seller,
        image:        form.image        || null,
        image_fav:    form.image_fav    || null,
        sketch_image: form.sketch_image || null,
        colors:   ['Charcoal','Navy','White','Ivory','Cream','Black'],
        fabrics:  ['Premium Wool','Pure Cotton','Linen','Silk Blend'],
        features: ['Custom tailor measurements','Premium quality stitching','Choice of lining','Perfect fit guarantee'],
      };

      let productId = editProduct?.id;
      if (editProduct) {
        await supabase.from('products').update(payload).eq('id', editProduct.id);
      } else {
        const { data } = await supabase.from('products').insert([payload]).select().single();
        productId = data?.id;
      }
      if (!productId) throw new Error('No product ID returned');

      // Upload queued swatch files
      if (swatchQueue.length > 0) {
        setSwatchUploading(true);
        for (const { file } of swatchQueue) {
          const url = await uploadToR2(file, 'fabrics');
          await supabase.from('fabric_swatches').insert([{
            product_id: productId,
            name: file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
            image: url,
            is_visible: true,
          }]);
        }
        setSwatchUploading(false);
      }

      setMsg('✅ Product saved!');
      setShowModal(false);
      loadProducts();
    } catch (e: unknown) {
      setMsg(`❌ ${e instanceof Error ? e.message : 'Error saving product'}`);
    } finally {
      setSaving(false); setSwatchUploading(false);
    }
  }

  async function handleDeleteProduct(id: string) {
    if (!confirm('Delete this product and all its swatches permanently?')) return;
    // Get swatch images to delete from R2
    const { data: swatches } = await supabase.from('fabric_swatches').select('image').eq('product_id', id);
    for (const sw of swatches || []) await deleteImageFromR2(sw.image);
    await supabase.from('fabric_swatches').delete().eq('product_id', id);
    await supabase.from('products').delete().eq('id', id);
    loadProducts();
  }

  return (
    <>
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title">Products</h1>
          <p className="page-subtitle">Manage garment catalogue — images, swatches and visibility</p>
        </div>
        <button id="add-product-btn" className="btn btn-primary" onClick={openAdd}>➕ Add Product</button>
      </div>

      {msg && <div className={`alert ${msg.startsWith('✅') ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: 16 }}>{msg}</div>}

      {/* ── Table ── */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">All Products ({products.length})</span>
        </div>
        {loading ? (
          <div className="loading-center"><div className="spinner" /> Loading…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Image</th><th>Name</th><th>Category</th><th>Top Seller</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {products.map(p => (
                  <tr key={p.id}>
                    <td>
                      {p.image
                        ? <img src={p.image} alt={p.name} className="thumb" style={{ cursor: 'zoom-in' }} onClick={() => setLightboxImg(p.image!)} />
                        : <div className="thumb" style={{ display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.2rem' }}>👔</div>}
                    </td>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td><span className="badge badge-purple">{p.category}</span></td>
                    <td>{p.is_top_seller ? <span className="badge badge-green">⭐ Yes</span> : <span className="badge" style={{ background:'var(--bg)', color:'var(--text-muted)' }}>No</span>}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => openEdit(p)}>✏️ Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteProduct(p.id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr><td colSpan={5}><div className="empty-state"><div className="empty-state-icon">👔</div><div className="empty-state-text">No products yet.</div></div></td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ══ MODAL ══════════════════════════════════════════════════════════════ */}
      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal" style={{ maxWidth: 680 }}>
            <div className="modal-header">
              <h2 className="modal-title">{editProduct ? `Edit — ${editProduct.name}` : 'Add New Product'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <div style={{ overflow: 'hidden' }}>

              {/* ── Section 1: Basic Info ──────────────────────────────────── */}
              <div style={{ padding: '24px 24px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>1 · Basic Info</div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Product Name *</label>
                    <input id="product-name" className="form-input" value={form.name}
                      onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. Royal Heritage Suit" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category *</label>
                    <select id="product-category" className="form-select" value={form.category}
                      onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                      {CATEGORIES_LIST.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea id="product-desc" className="form-textarea" value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Describe the garment, style, fabric, occasion…" />
                </div>
                <div className="toggle-wrap">
                  <label className="toggle">
                    <input type="checkbox" checked={form.is_top_seller}
                      onChange={e => setForm(f => ({ ...f, is_top_seller: e.target.checked }))} />
                    <span className="toggle-slider" />
                  </label>
                  <span className="form-label" style={{ marginBottom: 0 }}>⭐ Mark as Top Seller</span>
                </div>
              </div>

              {/* ── Section 2: Key Product Images ─────────────────────────── */}
              <div style={{ padding: '20px 24px', borderTop: '1px solid var(--border)', background: 'rgba(139,92,246,0.03)', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>2 · Key Product Images</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 3 }}>Primary display, hover alternate, and sketch overlay shown on the website</div>
                </div>
                <SingleImagePicker label="📷 Main Image"      value={form.image}        inputId="pick-main"   uploading={imgUploading.image}        onPick={f => handleSingleImage('image', f)} onZoom={(url) => setLightboxImg(url)} />
                <SingleImagePicker label="🔄 Alternate Image" value={form.image_fav}    inputId="pick-fav"    uploading={imgUploading.image_fav}    onPick={f => handleSingleImage('image_fav', f)} onZoom={(url) => setLightboxImg(url)} />
                <SingleImagePicker label="✏️ Sketch Image"    value={form.sketch_image} inputId="pick-sketch" uploading={imgUploading.sketch_image} onPick={f => handleSingleImage('sketch_image', f)} onZoom={(url) => setLightboxImg(url)} />
              </div>

              {/* ── Section 3: Fabric Swatches ────────────────────────────── */}
              <div style={{ padding: '20px 24px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>3 · Fabric Swatches</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 3 }}>
                    Toggle 👁 to show/hide from customers &nbsp;·&nbsp; 🗑️ to permanently delete from database + storage
                  </div>
                </div>
                <SwatchGrid
                  existing={swatchItems}
                  queued={swatchQueue}
                  onToggleVisible={handleToggleSwatch}
                  onDeleteExisting={handleDeleteSwatch}
                  onAddFiles={queueSwatchFiles}
                  onRemoveQueued={i => setSwatchQueue(q => q.filter((_, j) => j !== i))}
                  uploading={swatchUploading}
                  onZoom={(url) => setLightboxImg(url)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
              <button id="save-product-btn" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? <><div className="spinner" />Saving…</> : `💾 ${editProduct ? 'Update' : 'Create Product'}`}
              </button>
            </div>
          </div>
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
