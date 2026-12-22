'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import LoginView from '@/components/LoginView';
import MudiApp from '@/components/MudiApp';

export default function HomePage() {
  const [status, setStatus] = useState<'checking' | 'login' | 'ready'>('checking');
  const [shopName, setShopName] = useState('রহিম গ্রোসারি');

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      if (data.shopName) setShopName(data.shopName);
      setStatus(data.authenticated ? 'ready' : 'login');
    } catch {
      setStatus('login');
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (status === 'checking') {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div className="brand-logo" style={{ width: 52, height: 52 }}>
          <ShoppingBag size={24} />
        </div>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          মুদি ম্যানেজার চালু হচ্ছে...
        </span>
      </div>
    );
  }

  if (status === 'login') {
    return <LoginView shopName={shopName} onSuccess={() => setStatus('ready')} />;
  }

  return <MudiApp onLoggedOut={() => setStatus('login')} />;
}
