'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

import { compressImage } from '@/lib/compressImage';

const R2 = process.env.NEXT_PUBLIC_CLOUDFLARE_R2_URL ?? '';

type Category = { id: string; name: string; slug: string; created_at: string; };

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

export default function CategoriesPage() {
  const router = useRouter();
  const supabase = createClient();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ name: '', slug: '' });
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgPreview, setImgPreview] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login');
    });
    loadCategories();
  }, []);

  async function loadCategories() {
    setLoading(true);
    const { data } = await supabase.from('categories').select('*').order('name');
    setCategories(data || []);
    setLoading(false);
  }

  function handleImgPick(file: File) {
    setImgFile(file);
    const reader = new FileReader();
    reader.onload = e => setImgPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }

  async function handleSave() {
    if (!form.name || !form.slug) { setMsg('❌ Name and slug are required.'); return; }
    setSaving(true); setMsg('');
    try {
      await supabase.from('categories').insert([{ name: form.name, slug: form.slug }]);
      setMsg('✅ Category added!');
      setShowModal(false);
      setForm({ name: '', slug: '' });
      setImgFile(null); setImgPreview('');
      loadCategories();
    } catch (e: unknown) {
      setMsg(`❌ ${e instanceof Error ? e.message : 'Error saving category'}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete category "${name}"? Products in this category will NOT be deleted.`)) return;
    await supabase.from('categories').delete().eq('id', id);
    loadCategories();
  }

  return (
    <>
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-subtitle">Manage garment categories. Add new ones as your collection grows.</p>
        </div>
        <button id="add-category-btn" className="btn btn-primary" onClick={() => { setForm({ name: '', slug: '' }); setImgPreview(''); setShowModal(true); }}>
          ➕ Add Category
        </button>
      </div>

      {msg && <div className={`alert ${msg.startsWith('✅') ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: 16 }}>{msg}</div>}

      <div className="card">
        <div className="card-header"><span className="card-title">All Categories ({categories.length})</span></div>
        {loading ? (
          <div className="loading-center"><div className="spinner" /> Loading...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Slug</th><th>Created</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {categories.map(c => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td><code style={{ background: 'var(--bg)', padding: '2px 6px', borderRadius: 4, fontSize: '0.8rem', color: 'var(--accent)' }}>{c.slug}</code></td>
                    <td style={{ color: 'var(--text-muted)' }}>{new Date(c.created_at).toLocaleDateString('en-IN')}</td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c.id, c.name)}>🗑️ Delete</button>
                    </td>
                  </tr>
                ))}
                {categories.length === 0 && (
                  <tr><td colSpan={4}><div className="empty-state"><div className="empty-state-icon">🗂️</div><div className="empty-state-text">No categories yet.</div></div></td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Add New Category</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Category Name *</label>
                <input id="cat-name" className="form-input" value={form.name} placeholder="e.g. Indo Western"
                  onChange={e => setForm(f => ({ ...f, name: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Slug *</label>
                <input id="cat-slug" className="form-input" value={form.slug} placeholder="e.g. indo-western"
                  onChange={e => setForm(f => ({ ...f, slug: e.target.value }))} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
              <button id="save-category-btn" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? <><div className="spinner" />Saving...</> : '💾 Save Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
