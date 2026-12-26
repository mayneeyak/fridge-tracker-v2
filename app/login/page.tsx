'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    if (error) setErr(error.message);
    else setSent(true);
    setBusy(false);
  }

  async function verify() {
    setBusy(true); setErr('');
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(), token: code.trim(), type: 'email',
    });
    if (error) setErr(error.message);
    setBusy(false);
  }

  const input = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-600 dark:bg-slate-700';
  const label = 'block text-xs font-semibold text-slate-500 dark:text-slate-400';

  return (
    <div className="flex flex-col items-center pt-16">
      <div className="text-5xl">🧊</div>
      <h1 className="mt-2 text-2xl font-bold">Fridge Tracker</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Cut food waste. Eat what you have first.
      </p>

      <div className="mt-8 w-full max-w-sm space-y-3">
        <div>
          <label className={label}>Email</label>
          <input className={input} type="email" inputMode="email" autoCapitalize="none"
            placeholder="you@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} />
        </div>

        {!sent ? (
          <button onClick={sendCode} disabled={busy || !email.includes('@')}
            className="min-h-12 w-full rounded-xl bg-green-600 text-base font-semibold text-white disabled:opacity-50">
            {busy ? 'Sending…' : 'Email me a login code'}
          </button>
        ) : (
          <>
            <div>
              <label className={label}>6-digit code from your email</label>
              <input className={input} inputMode="numeric" placeholder="123456"
                value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <button onClick={verify} disabled={busy || code.trim().length < 6}
              className="min-h-12 w-full rounded-xl bg-green-600 text-base font-semibold text-white disabled:opacity-50">
              {busy ? 'Checking…' : 'Log in'}
            </button>
            <button onClick={() => { setSent(false); setCode(''); }}
              className="min-h-11 w-full text-sm text-slate-500">Use a different email</button>
          </>
        )}
        {err && <p className="text-center text-sm text-red-600">{err}</p>}
      </div>
    </div>
  );
}
