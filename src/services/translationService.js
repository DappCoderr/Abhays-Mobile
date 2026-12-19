import { aiApi } from '../api/services/ai';
import { hardcodedTranslations } from '../translations/hardcoded';

function normalizeHindiBrand(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/आभ्यास/g, 'अभ्यास');
}

const MAX_CACHE_ENTRIES = 1000;

export class TranslationService {
  constructor() {
    this.queue = [];
    this.cache = new Map();
    this.batchTimeout = null;
    this.epoch = 0;
  }

  _setCache(key, value) {
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, value);
    if (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) this.cache.delete(oldestKey);
    }
  }

  /**
   * Synchronous lookup for English passthrough, hardcoded dictionary overrides,
   * and cached batch translations. Returns null on a cache miss when async lookup is needed.
   */
  translateSync(text, targetLang = 'hi') {
    if (!text || typeof text !== 'string') return text;
    if (targetLang === 'en') return text;

    if (targetLang === 'hi') {
      const trimmedText = text.trim();
      if (hardcodedTranslations[trimmedText]) {
        const match = text.match(/^(\s*)(.*?)(\s*)$/);
        const leading = match ? match[1] : '';
        const trailing = match ? match[3] : '';
        return leading + hardcodedTranslations[trimmedText] + trailing;
      }
    }

    const cacheKey = `${targetLang}:${text}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    return null;
  }

  /**
   * Request translation for a text string via hardcoded overrides, cache,
   * or a 200ms debounced batch call to POST /api/v1/ai/translate.
   */
  async translate(text, targetLang = 'hi') {
    if (!text || typeof text !== 'string') return text;
    if (targetLang === 'en') return text;

    const immediate = this.translateSync(text, targetLang);
    if (immediate !== null) return immediate;

    const cacheKey = `${targetLang}:${text}`;
    return new Promise((resolve) => {
      this.queue.push({ text, targetLang, resolve, cacheKey });
      this.scheduleBatch();
    });
  }

  scheduleBatch() {
    if (this.batchTimeout) return;
    this.batchTimeout = setTimeout(() => {
      this.batchTimeout = null;
      this.processBatch();
    }, 200);
  }

  async processBatch() {
    if (this.queue.length === 0) return;

    const batch = [...this.queue];
    this.queue = [];

    const batchesByLang = batch.reduce((acc, item) => {
      if (!acc[item.targetLang]) acc[item.targetLang] = [];
      acc[item.targetLang].push(item);
      return acc;
    }, {});

    const batchEpoch = this.epoch;

    for (const [lang, items] of Object.entries(batchesByLang)) {
      const uniqueTexts = [...new Set(items.map((item) => item.text))];
      try {
        const response = await aiApi.translateTexts({
          texts: uniqueTexts,
          source: 'en',
          target: lang,
        });

        const payload = response?.data?.data ?? response?.data;
        if (payload && typeof payload === 'object') {
          items.forEach((item) => {
            const rawTranslated = payload[item.text];
            let translated = rawTranslated || item.text;
            if (lang === 'hi' && typeof translated === 'string') {
              translated = normalizeHindiBrand(translated);
            }
            if (batchEpoch === this.epoch && rawTranslated) {
              this._setCache(item.cacheKey, translated);
            }
            item.resolve(translated);
          });
        } else {
          items.forEach((item) => item.resolve(item.text));
        }
      } catch {
        items.forEach((item) => item.resolve(item.text));
      }
    }
  }

  clearCache() {
    this.epoch += 1;
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
      this.batchTimeout = null;
    }
    this.cache.clear();
  }
}

const translationService = new TranslationService();
export default translationService;
