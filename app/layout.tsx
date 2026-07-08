import type { Metadata } from 'next';
import './globals.css';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

export const metadata: Metadata = {
  title: 'Admin — Madhu Textorium',
  description: 'Admin panel for Madhu Textorium',
  robots: 'noindex, nofollow',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Get current path to skip redirect on login page
  // Auth guard: non-login pages require authentication
  const isLoginPage = false; // Layout only wraps protected pages

  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        {user ? (
          <div className="admin-shell">
            <Sidebar />
            <main className="admin-main">{children}</main>
          </div>
        ) : (
          // Redirect to login happens in each page; here just render children
          <>{children}</>
        )}
      </body>
    </html>
  );
}
