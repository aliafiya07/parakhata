'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { SupportedLanguage } from '@/lib/db/types';
import { getTranslations, type Translations } from '@/lib/i18n';

interface ShopMeta {
  name: string;
  location: string;
  defaultLanguage: SupportedLanguage;
}

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: Translations;
  shop: ShopMeta;
  refreshShop: () => Promise<void>;
}

const DEFAULT_SHOP: ShopMeta = {
  name: 'ParaKhata Neighbourhood Store',
  location: 'Salt Lake, Kolkata',
  defaultLanguage: 'en',
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>('en');
  const [shop, setShop] = useState<ShopMeta>(DEFAULT_SHOP);

  const refreshShop = useCallback(async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as { shop?: Partial<ShopMeta> };
      if (!json.shop) return;

      const nextShop: ShopMeta = {
        name: json.shop.name || DEFAULT_SHOP.name,
        location: json.shop.location || DEFAULT_SHOP.location,
        defaultLanguage:
          json.shop.defaultLanguage === 'bn' || json.shop.defaultLanguage === 'hi'
            ? json.shop.defaultLanguage
            : 'en',
      };
      setShop(nextShop);

      let hasLocalOverride = false;
      try {
        const saved = window.localStorage.getItem('parakhata_lang');
        hasLocalOverride = saved === 'en' || saved === 'bn' || saved === 'hi';
      } catch {
        hasLocalOverride = false;
      }

      if (!hasLocalOverride) {
        setLanguageState(nextShop.defaultLanguage);
      }
    } catch {
      // Keep defaults when offline or initializing
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('parakhata_lang');
      if (saved === 'en' || saved === 'bn' || saved === 'hi') {
        setLanguageState(saved);
      }
    } catch {
      // Ignore storage access errors
    }

    refreshShop();

    const handleShopUpdate = () => {
      void refreshShop();
    };
    window.addEventListener('parakhata:shop-updated', handleShopUpdate);
    return () => window.removeEventListener('parakhata:shop-updated', handleShopUpdate);
  }, [refreshShop]);

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem('parakhata_lang', lang);
    } catch {
      // Ignore storage access errors
    }
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: getTranslations(language), shop, refreshShop }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
