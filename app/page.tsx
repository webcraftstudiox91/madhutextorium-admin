import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

async function getStats() {
  const supabase = await createClient();
  const [products, categories, orders, reviews] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }),
    supabase.from('categories').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('id', { count: 'exact', head: true }),
    supabase.from('reviews').select('id', { count: 'exact', head: true }),
  ]);
  // Count orders with photos
  const { count: withPhotos } = await supabase
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .not('photo_front_url', 'is', null);

  return {
    products: products.count ?? 0,
    categories: categories.count ?? 0,
    orders: orders.count ?? 0,
    reviews: reviews.count ?? 0,
    withPhotos: withPhotos ?? 0,
  };
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const stats = await getStats();

  const STAT_CARDS = [
    { icon: '👔', label: 'Total Products', value: stats.products, color: '#8b5cf6' },
    { icon: '🗂️', label: 'Categories', value: stats.categories, color: '#3b82f6' },
    { icon: '📋', label: 'Customer Orders', value: stats.orders, color: '#10b981' },
    { icon: '📸', label: 'Orders with Photos', value: stats.withPhotos, color: '#ec4899' },
    { icon: '⭐', label: 'Customer Reviews', value: stats.reviews, color: '#f59e0b' },
  ];

  const QUICK_ACTIONS = [
    { href: '/products', icon: '➕', label: 'Add New Product', desc: 'Upload images & create a product listing' },
    { href: '/categories', icon: '🗂️', label: 'Add Category', desc: 'Create a new garment category' },
    { href: '/orders', icon: '📋', label: 'View Orders', desc: 'Manage customer customization requests' },
    { href: '/reviews', icon: '⭐', label: 'Manage Reviews', desc: 'Approve or delete customer reviews' },
    { href: '/home-image', icon: '🖼️', label: 'Change Home Background', desc: 'Upload new hero images for light/dark themes' },
  ];

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Welcome back! Here&apos;s an overview of Madhu Textorium.</p>
      </div>

      <div className="stats-grid">
        {STAT_CARDS.map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon" style={{ background: `${s.color}18`, borderColor: `${s.color}40`, color: s.color }}>
              <span style={{ fontSize: '1.1rem' }}>{s.icon}</span>
            </div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Quick Actions</h2>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px,1fr))', gap: 16 }}>
            {QUICK_ACTIONS.map(a => (
              <a key={a.href} href={a.href} className="quick-action-link">
                <div className="quick-action-card">
                  <div style={{ fontSize: '1.5rem', marginBottom: 8 }}>{a.icon}</div>
                  <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>{a.label}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.desc}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
