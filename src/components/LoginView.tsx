'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, User } from 'lucide-react';

interface LoginViewProps {
  shopName: string;
  onSuccess: () => void;
}

export default function LoginView({ shopName, onSuccess }: LoginViewProps) {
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

  function fillDemo() {
    setUsername('admin');
    setPassword('admin123');
    setError('');
  }

  return (
    <main className="login-page">
      <div className="login-stack">
        <div className="login-badge">
          <Lock size={24} />
        </div>

        <div className="login-title">
          <h1>অ্যাডমিন লগইন</h1>
          <p>{shopName} · মুদি ম্যানেজার</p>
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

        <div className="login-hint-card">
          <div className="login-hint-title">
            <span>লগইন তথ্য</span>
            <button
              type="button"
              onClick={fillDemo}
              style={{ color: 'var(--brand)', fontSize: 12, fontWeight: 600 }}
            >
              অটো-পূরণ করুন
            </button>
          </div>
          <div className="login-hint-row">
            <span>ইউজারনেম</span>
            <code>admin</code>
          </div>
          <div className="login-hint-row">
            <span>পাসওয়ার্ড</span>
            <code>admin123</code>
          </div>
        </div>
      </div>
    </main>
  );
}
