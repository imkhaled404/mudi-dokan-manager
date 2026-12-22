'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import LoginView from '@/components/LoginView';
import MudiApp from '@/components/MudiApp';
import SuperAdminApp from '@/components/SuperAdminApp';

type ViewMode = 'checking' | 'login' | 'super_admin' | 'shop';

export default function HomePage() {
  const [mode, setMode] = useState<ViewMode>('checking');

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      if (!data.authenticated) {
        setMode('login');
        return;
      }
      if (data.role === 'super_admin' && !data.impersonatingShopId) {
        setMode('super_admin');
        return;
      }
      setMode('shop');
    } catch {
      setMode('login');
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (mode === 'checking') {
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

  if (mode === 'login') {
    return <LoginView onSuccess={checkAuth} />;
  }

  if (mode === 'super_admin') {
    return (
      <SuperAdminApp
        onLoggedOut={() => setMode('login')}
        onEnterShop={() => setMode('shop')}
      />
    );
  }

  return (
    <MudiApp
      onLoggedOut={() => setMode('login')}
      onExitImpersonation={() => setMode('super_admin')}
    />
  );
}
