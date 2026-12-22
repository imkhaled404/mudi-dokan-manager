'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, Store, User } from 'lucide-react';

interface LoginViewProps {
  onSuccess: () => void;
}

export default function LoginView({ onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'লগইন ব্যর্থ হয়েছে।');
      } else {
        onSuccess();
      }
    } catch {
      setError('সার্ভারের সাথে সংযোগ করা যাচ্ছে না।');
    } finally {
      setLoading(false);
    }
  }

  function fillCreds(u: string, p: string) {
    setUsername(u);
    setPassword(p);
    setError('');
  }

  return (
    <main className="login-page">
      <div className="login-stack">
        <div className="login-badge">
          <Lock size={24} />
        </div>

        <div className="login-title">
          <h1>মুদি – দোকান ম্যানেজার</h1>
          <p>সুপার অ্যাডমিন অথবা আপনার দোকানের অ্যাকাউন্টে লগইন করুন</p>
        </div>

        <form className="login-card" onSubmit={handleSubmit} id="login-form">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field">
              <label htmlFor="login-username">ইউজারনেম</label>
              <div className="input-icon-wrap">
                <User size={16} className="input-icon-left" />
                <input
                  id="login-username"
                  type="text"
                  className="input"
                  placeholder="আপনার ইউজারনেম লিখুন"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-password">পাসওয়ার্ড</label>
              <div className="input-icon-wrap">
                <Lock size={16} className="input-icon-left" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: 40 }}
                  placeholder="আপনার পাসওয়ার্ড লিখুন"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="পাসওয়ার্ড দেখুন"
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                style={{
                  background: 'var(--red-soft)',
                  color: 'var(--red)',
                  padding: '9px 12px',
                  borderRadius: 10,
                  fontSize: 13.5,
                  fontWeight: 500,
                }}
              >
                {error}
              </div>
            )}

            <button
              id="login-submit-btn"
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 16px', fontSize: 15 }}
              disabled={loading}
            >
              <LogIn size={17} />
              {loading ? 'লগইন হচ্ছে...' : 'লগইন'}
            </button>
          </div>
        </form>

        <div className="login-hint-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="login-hint-title" style={{ marginBottom: 0 }}>
            <span>ডেমো লগইন তথ্য</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 10,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} style={{ color: 'var(--brand)' }} />
              <div style={{ fontSize: 12.5 }}>
                <strong>সুপার অ্যাডমিন</strong>
                <div style={{ color: 'var(--text-muted)' }}>
                  <code>superadmin</code> / <code>super123</code>
                </div>
              </div>
            </div>
            <button
              id="fill-superadmin-btn"
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => fillCreds('superadmin', 'super123')}
            >
              পূরণ করুন
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 10,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Store size={16} style={{ color: 'var(--green)' }} />
              <div style={{ fontSize: 12.5 }}>
                <strong>ডেমো দোকান (রহিম গ্রোসারি)</strong>
                <div style={{ color: 'var(--text-muted)' }}>
                  <code>admin</code> / <code>admin123</code>
                </div>
              </div>
            </div>
            <button
              id="fill-demo-shop-btn"
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => fillCreds('admin', 'admin123')}
            >
              পূরণ করুন
            </button>
          </div>
        </div>
        <div
          style={{
            width: '100%',
            textAlign: 'center',
            fontSize: 13.5,
            color: 'var(--text-secondary)',
          }}
        >
          নতুন দোকান যুক্ত করতে চান?{' '}
          <a
            href="https://mudi-dokan-website.vercel.app/#register"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--brand)', fontWeight: 700 }}
          >
            এখান থেকে রেজিস্ট্রেশন করুন →
          </a>
        </div>
      </div>
    </main>
  );
}
