"use client";

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { company } from '@/content/company';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

// Roles allowed into the content workspace. Keep in sync with the guard in
// app/admin/page.tsx and the check in app/api/admin/seed/route.ts.
const ADMIN_ROLES = ['admin', 'editor'];

// fetch() rejects with a bare "Failed to fetch" for CSP blocks, DNS failures and
// offline browsers. Say what to check instead of showing that.
function friendlyError(message: string): string {
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
    return 'Could not reach the Supabase server. Check your connection, the NEXT_PUBLIC_SUPABASE_URL value, and that this site is allowed to connect to it.';
  }
  return message;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    const supabase = getSupabaseBrowserClient();
    try {
      // 1. Authenticate with Supabase Auth (email + password).
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      // The client returns a plain { message } object, not an Error, so pass the message on explicitly.
      if (signInError) throw new Error(friendlyError(signInError.message));

      // 2. Confirm the session was actually stored (sessionStorage can be blocked) before relying on it.
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Signed in, but the browser could not keep the session. Allow site storage for this page and try again.');

      // 3. Look up this user's row in admin_profiles.
      const { data: profile, error: profileError } = await supabase.from('admin_profiles').select('full_name,role').eq('user_id', session.user.id).maybeSingle();
      if (profileError) throw new Error(`Signed in, but the administrator profile could not be read: ${friendlyError(profileError.message)}`);
      if (!profile) throw new Error('Signed in, but this account has no administrator profile.');

      // 4. Authorize by role.
      if (!ADMIN_ROLES.includes(profile.role)) throw new Error('This account does not have permission to use the content workspace.');

      // 5. Go to the existing admin dashboard route.
      router.replace('/admin');
      router.refresh();
    } catch (err) {
      // Never leave a session behind for a login that was not fully authorised.
      try { await supabase.auth.signOut(); } catch { /* storage unavailable: nothing to clear */ }
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally { setBusy(false); }
  }

  return <div className="flex min-h-[70vh] items-center justify-center bg-parchment px-6 py-16"><div className="w-full max-w-md">
    <div className="rounded-sm border border-stone/20 bg-paper p-8 shadow-sm">
      <div className="mb-8 flex flex-col items-center text-center"><span className="mb-4 flex items-center rounded-sm bg-paper px-2 py-1"><Image src="/images/logo-nav-light.png" alt={company.name} width={100} height={90} className="h-16 w-auto object-contain dark:hidden" /><Image src="/images/logo-nav-dark.png" alt={company.name} width={100} height={90} className="hidden h-16 w-auto object-contain dark:block" /></span><h1 className="font-serif text-2xl text-ink">Staff sign in</h1><p className="mt-1 text-sm text-stone">{company.name} · Content management</p></div>
      <form onSubmit={handleSubmit} className="space-y-5"><div><label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wide text-stone">Email</label><input id="email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-1.5 w-full rounded-sm border border-stone/30 bg-parchment px-3 py-2.5 text-sm text-ink outline-none focus:border-field focus:ring-1 focus:ring-field" placeholder="you@example.com" /></div>
      <div><label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wide text-stone">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 w-full rounded-sm border border-stone/30 bg-parchment px-3 py-2.5 text-sm text-ink outline-none focus:border-field focus:ring-1 focus:ring-field" placeholder="Your password" /></div>
      {error && <p role="alert" className="rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="w-full rounded-sm bg-field px-6 py-3 text-sm font-medium text-paper transition hover:bg-ink disabled:cursor-wait disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button></form>
    </div><p className="mt-6 text-center text-sm text-stone"><Link href="/" className="text-clay underline underline-offset-4">Return to public site</Link></p>
  </div></div>;
}
