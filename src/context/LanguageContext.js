import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { safeGetItem, safeSetItem } from '../api/storage';
import translationService from '../services/translationService';

const STORAGE_KEY = 'abhyas.language';

const DEFAULT_VALUE = {
  language: 'en',
  changeLanguage: () => {},
  toggleLanguage: () => {},
  isTranslating: false,
  setIsTranslating: () => {},
  translationVersion: 0,
  refreshTranslation: () => {},
};

const LanguageContext = createContext(null);

export const useLanguage = () => useContext(LanguageContext) || DEFAULT_VALUE;

export function LanguageProvider({ children, language: controlledLang, onChangeLanguage }) {
  const isControlled = controlledLang === 'en' || controlledLang === 'hi';
  const [internalLang, setInternalLang] = useState('en');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationVersion, setTranslationVersion] = useState(0);

  useEffect(() => {
    if (isControlled) return undefined;
    let active = true;
    safeGetItem(STORAGE_KEY)
      .then((saved) => {
        if (active && (saved === 'en' || saved === 'hi')) {
          setInternalLang(saved);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isControlled]);

  const language = isControlled ? controlledLang : internalLang;

  const changeLanguage = useCallback(
    async (nextLang) => {
      if (nextLang !== 'en' && nextLang !== 'hi') return;
      if (typeof onChangeLanguage === 'function') {
        await onChangeLanguage(nextLang);
        return;
      }
      setInternalLang(nextLang);
      await safeSetItem(STORAGE_KEY, nextLang);
    },
    [onChangeLanguage]
  );

  const toggleLanguage = useCallback(() => {
    const nextLang = language === 'en' ? 'hi' : 'en';
    return changeLanguage(nextLang);
  }, [language, changeLanguage]);

  const refreshTranslation = useCallback(() => {
    translationService.clearCache();
    setTranslationVersion((prev) => prev + 1);
  }, []);

  const value = useMemo(
    () => ({
      language,
      changeLanguage,
      toggleLanguage,
      isTranslating,
      setIsTranslating,
      translationVersion,
      refreshTranslation,
    }),
    [language, changeLanguage, toggleLanguage, isTranslating, translationVersion, refreshTranslation]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
