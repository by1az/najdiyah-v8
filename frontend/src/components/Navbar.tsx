'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Logo } from './Logo';
import { offlineStorage } from '../lib/api';
import { useLanguage } from '../lib/LanguageContext';
import { 
  Wifi, 
  WifiOff, 
  ShieldCheck, 
  RefreshCw,
  Languages,
  Sparkles,
  LogIn,
  LogOut,
  UserCheck
} from 'lucide-react';

interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role: string;
  email: string;
}

export const Navbar: React.FC = () => {
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const [offlineCount, setOfflineCount] = useState(0);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const { language, toggleLanguage, t, isRTL } = useLanguage();

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const checkDrafts = () => {
      setOfflineCount(offlineStorage.getDrafts().length);
    };
    checkDrafts();
    const interval = setInterval(checkDrafts, 5000);

    // Fetch verified session profile
    fetchSession();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const fetchSession = async () => {
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
      } else {
        setCurrentUser(null);
      }
    } catch (err) {
      setCurrentUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setCurrentUser(null);
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Logout error', err);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-najdi-cream/95 backdrop-blur-md border-b border-najdi-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-4">
          <Link href="/" className="hover:opacity-90 transition-opacity">
            <Logo size="md" />
          </Link>
          <Link
            href="/test-lab"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-amber-600 to-amber-700 text-white shadow-sm hover:from-amber-700 hover:to-amber-800 transition"
          >
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>{isRTL ? 'معمل الاختبار المباشر' : 'Live Test Lab'}</span>
          </Link>
        </div>

        {/* Center: At-Turaif UNESCO World Heritage Banner */}
        <div className="hidden md:flex items-center gap-2 bg-najdi-green/10 border border-najdi-green/20 px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-4 h-4 text-najdi-green" />
          <span className="text-xs font-semibold text-najdi-dark">
            {t('heritage.site_banner')}
          </span>
        </div>

        {/* Right: Language Switcher, Offline Indicator & User */}
        <div className="flex items-center gap-3">
          {/* Language Toggle Button */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 text-xs font-bold text-najdi-dark bg-white hover:bg-stone-50 border border-najdi-border px-3 py-1.5 rounded-lg shadow-xs transition cursor-pointer"
            title={language === 'ar' ? 'Switch to English' : 'التحويل للغة العربية'}
          >
            <Languages className="w-4 h-4 text-najdi-gold" />
            <span>{language === 'ar' ? 'English' : 'العربية'}</span>
          </button>

          {/* Offline Sync Status Badge */}
          {offlineCount > 0 && (
            <Link 
              href="/inspect" 
              className="flex items-center gap-1.5 text-xs bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full animate-pulse font-medium"
              title={isRTL ? 'انقر لمراجعة ومزامنة المسودات المحفوظة' : 'Click to review and sync pending offline drafts'}
            >
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{offlineCount} {isRTL ? 'مسودات معلقة' : 'Pending'}</span>
            </Link>
          )}

          {/* Network State */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-najdi-muted font-medium">
            {isOnline ? (
              <span className="flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <Wifi className="w-3.5 h-3.5" />
                <span>{t('status.online')}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                <WifiOff className="w-3.5 h-3.5" />
                <span>{t('status.offline')}</span>
              </span>
            )}
          </div>

          {/* User Profile / Login Button */}
          {currentUser ? (
            <div className="flex items-center gap-2 pl-2 border-l border-najdi-border">
              <div className="w-8 h-8 rounded-full bg-najdi-green text-white flex items-center justify-center font-bold text-xs shadow-inner uppercase">
                {currentUser.username.substring(0, 2)}
              </div>
              <div className="hidden lg:flex flex-col text-right">
                <span className="text-xs font-semibold text-najdi-dark leading-none">
                  {currentUser.full_name}
                </span>
                <span className="text-[10px] text-najdi-brown font-medium">
                  {currentUser.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg transition"
                title="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>تسجيل الدخول</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
