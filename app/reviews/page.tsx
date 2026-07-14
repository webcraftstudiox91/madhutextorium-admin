'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

type Review = {
  id: string;
  name: string;
  role: string | null;
  review: string;
  stars: number;
  initials: string | null;
  is_approved: boolean;
  created_at: string;
};

export default function ReviewsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login');
    });
    loadReviews();
  }, []);

  async function loadReviews() {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReviews(data || []);
    } catch (err: any) {
      console.error('Failed to load reviews:', err);
      setErrorMsg('Failed to load reviews. Make sure database table "reviews" exists.');
    } finally {
      setLoading(false);
    }
  }

  async function toggleApproval(review: Review) {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const updatedStatus = !review.is_approved;
      const { error } = await supabase
        .from('reviews')
        .update({ is_approved: updatedStatus })
        .eq('id', review.id);

      if (error) throw error;

      setReviews(prev =>
        prev.map(r => (r.id === review.id ? { ...r, is_approved: updatedStatus } : r))
      );
      setSuccessMsg(`Review by ${review.name} is now ${updatedStatus ? 'approved & visible' : 'hidden'}.`);
    } catch (err: any) {
      console.error('Error toggling approval:', err);
      setErrorMsg('Failed to update review status.');
    }
  }

  async function handleDeleteReview(review: Review) {
    if (!confirm(`Are you sure you want to permanently delete the review by "${review.name}"? This action cannot be undone.`)) {
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const { error } = await supabase
        .from('reviews')
        .delete()
        .eq('id', review.id);

      if (error) throw error;

      setReviews(prev => prev.filter(r => r.id !== review.id));
      setSuccessMsg(`Successfully deleted review by ${review.name}.`);
    } catch (err: any) {
      console.error('Error deleting review:', err);
      setErrorMsg('Failed to delete review.');
    }
  }

  // Stats
  const totalCount = reviews.length;
  const approvedCount = reviews.filter(r => r.is_approved).length;
  const pendingCount = totalCount - approvedCount;

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Manage Reviews</h1>
        <p className="page-subtitle">Approve, hide, or permanently delete customer reviews displayed on the main website.</p>
      </div>

      {/* Info Stats Bar */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-value">{totalCount}</div>
          <div className="stat-label">Total Reviews</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: 'var(--success)' }}>{approvedCount}</div>
          <div className="stat-label">Approved & Live</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: 'var(--warning)' }}>{pendingCount}</div>
          <div className="stat-label">Hidden / Unapproved</div>
        </div>
      </div>

      {successMsg && (
        <div style={{ padding: '12px 16px', background: 'var(--success-bg)', color: 'var(--success)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', marginBottom: 16 }}>
          ✓ {successMsg}
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: '12px 16px', background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', marginBottom: 16 }}>
          ⚠️ {errorMsg}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">All Customer Reviews</h2>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '40px 0', gap: 10 }}>
              <div className="spinner" style={{ width: 20, height: 20 }} />
              <span>Loading reviews…</span>
            </div>
          ) : reviews.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              No reviews found.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 600 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-hover)' }}>
                    <th style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Customer</th>
                    <th style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Rating</th>
                    <th style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Review Text</th>
                    <th style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Date</th>
                    <th style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Status</th>
                    <th style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--text-dim)', fontSize: '0.8rem', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map(r => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }} className="table-row-hover">
                      <td style={{ padding: '16px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>{r.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.role || 'Customer'}</div>
                      </td>
                      <td style={{ padding: '16px' }}>
                        <div style={{ display: 'flex', color: 'var(--warning)', gap: 2, fontSize: '0.9rem' }}>
                          {Array.from({ length: r.stars }).map((_, i) => (
                            <span key={i}>★</span>
                          ))}
                          {Array.from({ length: 5 - r.stars }).map((_, i) => (
                            <span key={i}>☆</span>
                          ))}
                        </div>
                      </td>
                      <td style={{ padding: '16px', maxWidth: '300px', fontSize: '0.85rem', color: 'var(--text-dim)', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                        &ldquo;{r.review}&rdquo;
                      </td>
                      <td style={{ padding: '16px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {new Date(r.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: '100px',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          background: r.is_approved ? 'var(--success-bg)' : 'var(--warning-bg)',
                          color: r.is_approved ? 'var(--success)' : 'var(--warning)',
                          border: '1px solid var(--border)'
                        }}>
                          {r.is_approved ? 'Approved' : 'Hidden'}
                        </span>
                      </td>
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => toggleApproval(r)}
                            className="btn btn-outline btn-sm"
                            style={{
                              borderColor: r.is_approved ? 'var(--warning)' : 'var(--success)',
                              color: r.is_approved ? 'var(--warning)' : 'var(--success)',
                              padding: '6px 12px',
                              fontSize: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            {r.is_approved ? '🚫 Hide' : '👁 Approve'}
                          </button>
                          <button
                            onClick={() => handleDeleteReview(r)}
                            className="btn btn-outline btn-sm"
                            style={{
                              borderColor: 'var(--danger)',
                              color: 'var(--danger)',
                              padding: '6px 12px',
                              fontSize: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            🗑️ Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
