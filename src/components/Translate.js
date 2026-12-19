import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import translationService from '../services/translationService';

export function translationSource(children) {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (!Array.isArray(children)) return null;

  const parts = [];
  for (const child of children) {
    if (child == null || child === false || child === true) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      parts.push(String(child));
      continue;
    }
    return null;
  }
  return parts.join('');
}

/**
 * Hook for translating dynamic string props (placeholders, button labels, alerts).
 */
export function useTranslate(sourceText) {
  const source = typeof sourceText === 'string' || typeof sourceText === 'number' ? String(sourceText) : '';
  const { language, translationVersion } = useLanguage();
  const requestKey = `${language}:${source}:${translationVersion}`;

  const syncMatch = source.trim().length > 0 ? translationService.translateSync(source, language) : source;
  const [state, setState] = useState(() => ({
    key: syncMatch !== null ? requestKey : '',
    text: syncMatch !== null ? syncMatch : source,
  }));

  useEffect(() => {
    if (!source.trim() || language === 'en') return undefined;

    const immediate = translationService.translateSync(source, language);
    if (immediate !== null) {
      setState({ key: requestKey, text: immediate });
      return undefined;
    }

    let mounted = true;
    translationService
      .translate(source, language)
      .then((result) => {
        if (mounted) setState({ key: requestKey, text: result });
      })
      .catch(() => {
        if (mounted) setState({ key: requestKey, text: source });
      });

    return () => {
      mounted = false;
    };
  }, [source, language, translationVersion, requestKey]);

  if (!source) return '';
  if (language === 'en') return source;
  if (syncMatch !== null) return syncMatch;
  return state.key === requestKey ? state.text : source;
}

/**
 * Translate component — wraps plain text or string/number interpolations
 * and translates via hardcoded overrides -> cache -> 200ms batched POST /ai/translate.
 */
export default function Translate({ children }) {
  const source = translationSource(children);
  const translated = useTranslate(source ?? '');

  if (source === null) {
    return <>{children}</>;
  }

  return <>{translated}</>;
}
