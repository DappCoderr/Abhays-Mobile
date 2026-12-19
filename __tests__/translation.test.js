import React from 'react';
import { Pressable, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { apiClient, resetClientConfig } from '../src/api/client';
import { LanguageProvider, useLanguage } from '../src/context/LanguageContext';
import Translate from '../src/components/Translate';
import LanguageToggleButton from '../src/components/LanguageToggleButton';
import translationService, { TranslationService } from '../src/services/translationService';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: async () => {},
  getItem: async () => null,
  removeItem: async () => {},
}));

const originalAdapter = apiClient.defaults.adapter;

beforeEach(() => {
  jest.useFakeTimers();
  resetClientConfig();
  translationService.clearCache();
});

afterEach(() => {
  jest.useRealTimers();
  apiClient.defaults.adapter = originalAdapter;
});

function collectText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (typeof node === 'object') return collectText(node.children);
  return '';
}

describe('Hindi/English translation system', () => {
  it('resolves hardcoded dictionary entries immediately and preserves whitespace', async () => {
    const svc = new TranslationService();
    await expect(svc.translate('The Abhyas', 'en')).resolves.toBe('The Abhyas');
    await expect(svc.translate('  The Abhyas ', 'hi')).resolves.toBe('  द अभ्यास ');
    expect(svc.translateSync('Study Planner', 'hi')).toBe('स्टडी प्लानर');
  });

  it('batches uncached strings after 200ms, calls /ai/translate, normalizes आभ्यास, and caches results', async () => {
    const calls = [];
    apiClient.defaults.adapter = async (config) => {
      calls.push({ url: config.url, body: JSON.parse(config.data) });
      return {
        status: 200,
        headers: {},
        config,
        data: {
          success: true,
          data: {
            'Flexible Plans': 'आभ्यास की लचीली योजनाएं',
            'Start Practice': 'अभ्यास शुरू करें',
          },
        },
      };
    };

    const svc = new TranslationService();
    const p1 = svc.translate('Flexible Plans', 'hi');
    const p2 = svc.translate('Flexible Plans', 'hi');
    const p3 = svc.translate('Start Practice', 'hi');

    expect(calls).toHaveLength(0);
    await act(async () => {
      jest.advanceTimersByTime(210);
      await Promise.resolve();
    });

    await expect(p1).resolves.toBe('अभ्यास की लचीली योजनाएं');
    await expect(p2).resolves.toBe('अभ्यास की लचीली योजनाएं');
    await expect(p3).resolves.toBe('अभ्यास शुरू करें');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('/ai/translate');
    expect(calls[0].body).toEqual({
      texts: ['Flexible Plans', 'Start Practice'],
      source: 'en',
      target: 'hi',
    });

    // Subsequent call uses in-memory cache without a network request
    await expect(svc.translate('Flexible Plans', 'hi')).resolves.toBe('अभ्यास की लचीली योजनाएं');
    expect(calls).toHaveLength(1);
  });

  it('falls back to original text when /ai/translate fails', async () => {
    apiClient.defaults.adapter = async () => {
      const err = new Error('Network down');
      err.response = { status: 500, data: { message: 'Server error' } };
      throw err;
    };

    const svc = new TranslationService();
    const p = svc.translate('Resilient Copy', 'hi');
    await act(async () => {
      jest.advanceTimersByTime(210);
      await Promise.resolve();
    });
    await expect(p).resolves.toBe('Resilient Copy');
  });

  it('Translate and LanguageToggleButton switch visible copy, interpolate values, and preserve nested JSX', async () => {
    let ctx;
    const calls = [];
    apiClient.defaults.adapter = async (config) => {
      calls.push(JSON.parse(config.data));
      return {
        status: 200,
        headers: {},
        config,
        data: {
          success: true,
          data: {
            'Unlock RAS access': 'RAS एक्सेस अनलॉक करें',
          },
        },
      };
    };

    function Probe() {
      ctx = useLanguage();
      const course = 'RAS';
      return (
        <View>
          <LanguageToggleButton />
          <Text><Translate>The Abhyas</Translate></Text>
          <Text><Translate>Unlock {course} access</Translate></Text>
          <Text>
            <Translate>
              <Text>Nested Child</Text>
            </Translate>
          </Text>
        </View>
      );
    }

    let tree;
    act(() => {
      tree = TestRenderer.create(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>
      );
    });

    expect(collectText(tree.toJSON())).toContain('The Abhyas');
    expect(collectText(tree.toJSON())).toContain('Unlock RAS access');
    expect(collectText(tree.toJSON())).toContain('Nested Child');

    const toggleBtn = tree.root.find(
      (node) => node.props?.accessibilityRole === 'button' && typeof node.props?.onPress === 'function'
    );
    await act(async () => {
      toggleBtn.props.onPress();
      await Promise.resolve();
    });

    expect(ctx.language).toBe('hi');
    expect(collectText(tree.toJSON())).toContain('द अभ्यास');

    await act(async () => {
      jest.advanceTimersByTime(220);
      await Promise.resolve();
    });

    expect(collectText(tree.toJSON())).toContain('RAS एक्सेस अनलॉक करें');
    expect(collectText(tree.toJSON())).toContain('Nested Child');
    expect(calls).toHaveLength(1);

    // refreshTranslation clears cache and re-queries API
    act(() => { ctx.refreshTranslation(); });
    await act(async () => {
      jest.advanceTimersByTime(220);
      await Promise.resolve();
    });
    expect(calls).toHaveLength(2);

    // Toggling back to EN restores English source copy
    await act(async () => {
      toggleBtn.props.onPress();
      await Promise.resolve();
    });
    expect(ctx.language).toBe('en');
    expect(collectText(tree.toJSON())).toContain('The Abhyas');
    expect(collectText(tree.toJSON())).toContain('Unlock RAS access');
  });
});
