import { describe, expect, it } from 'vitest';
import {
  calculateTurnCost,
  DEFAULT_MODEL_RULES,
  FALLBACK_MODEL_RULE,
  inferProvider,
  resolveModelRule,
} from '../src/server/pricing.js';

describe('pricing', () => {
  it('infers provider from model name', () => {
    expect(inferProvider('gemini-4-neon-medium')).toBe('Google');
    expect(inferProvider('claude-sonnet-5-5-medium')).toBe('Anthropic');
    expect(inferProvider('gpt-4o')).toBe('OpenAI');
    expect(inferProvider('o3-mini')).toBe('OpenAI');
    expect(inferProvider('openai/o3')).toBe('OpenAI');
    expect(inferProvider('openai/o4-mini')).toBe('OpenAI');
    expect(inferProvider('o10-custom')).toBe('Other');
    expect(inferProvider('deepseek-r1')).toBe('DeepSeek');
    expect(inferProvider('custom-model')).toBe('Other');
  });

  it('keeps the expected default model list', () => {
    expect(DEFAULT_MODEL_RULES.map((rule) => rule.pattern)).toEqual([
      'gemini-4-neon',
      'gemini-4-carbon',
      'gemini-4-argon',
      'gemini-4-hydrogen',
      'gemini-helium',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.1-pro',
      'claude-opus-5-5',
      'claude-sonnet-5-5',
    ]);
  });

  it('resolves supported default models including new Google models and dotted/hyphenated variants', () => {
    expect(resolveModelRule('gemini-4-neon-medium')).toMatchObject({
      pattern: 'gemini-4-neon',
      contextLimit: 512_000,
      inputPer1M: 3.0,
      outputPer1M: 15.0,
      cacheReadPer1M: 0.15,
    });
    expect(resolveModelRule('gemini-4-carbon-medium')).toMatchObject({
      pattern: 'gemini-4-carbon',
      contextLimit: 512_000,
      inputPer1M: 4.0,
      outputPer1M: 20.0,
      cacheReadPer1M: 0.2,
    });
    expect(resolveModelRule('gemini-4-argon-high')).toMatchObject({
      pattern: 'gemini-4-argon',
      contextLimit: 512_000,
      inputPer1M: 4.0,
      outputPer1M: 20.0,
      cacheReadPer1M: 0.2,
    });
    expect(resolveModelRule('gemini-4-hydrogen-medium')).toMatchObject({
      pattern: 'gemini-4-hydrogen',
      contextLimit: 512_000,
      inputPer1M: 1.5,
      outputPer1M: 7.5,
      cacheReadPer1M: 0.075,
    });
    expect(resolveModelRule('gemini-helium-high')).toMatchObject({
      pattern: 'gemini-helium',
      contextLimit: 512_000,
      inputPer1M: 1.5,
      outputPer1M: 7.5,
      cacheReadPer1M: 0.075,
    });
    expect(resolveModelRule('gemini-3.8-flash')).toMatchObject({
      pattern: 'gemini-3.8-flash',
      contextLimit: 1_048_576,
      inputPer1M: 1.5,
      outputPer1M: 7.5,
      cacheReadPer1M: 0.15,
    });
    expect(resolveModelRule('gemini-3-8-flash').pattern).toBe('gemini-3.8-flash');
    expect(resolveModelRule('gemini-3.6-flash')).toMatchObject({
      pattern: 'gemini-3.6-flash',
      contextLimit: 1_048_576,
      inputPer1M: 1.5,
      outputPer1M: 7.5,
      cacheReadPer1M: 0.15,
    });
    expect(resolveModelRule('gemini-3-6-flash').pattern).toBe('gemini-3.6-flash');
    expect(resolveModelRule('gemini-3.5-flash-lite')).toMatchObject({
      pattern: 'gemini-3.5-flash-lite',
      contextLimit: 1_048_576,
      inputPer1M: 0.3,
      outputPer1M: 2.5,
      cacheReadPer1M: 0.03,
    });
    expect(resolveModelRule('gemini-3-5-flash-lite').pattern).toBe(
      'gemini-3.5-flash-lite'
    );
    expect(resolveModelRule('gemini-3.1-pro-preview')).toMatchObject({
      pattern: 'gemini-3.1-pro',
      contextLimit: 1_048_576,
      inputPer1M: 2.0,
      outputPer1M: 12.0,
      cacheReadPer1M: 0.2,
    });
    expect(resolveModelRule('gemini-3-1-pro').pattern).toBe('gemini-3.1-pro');
    expect(resolveModelRule('claude-opus-5-5-medium')).toMatchObject({
      pattern: 'claude-opus-5-5',
      contextLimit: 1_000_000,
      inputPer1M: 4.0,
      outputPer1M: 20.0,
      cacheReadPer1M: 0.2,
    });
    expect(resolveModelRule('claude-sonnet-5-5-medium')).toMatchObject({
      pattern: 'claude-sonnet-5-5',
      contextLimit: 1_000_000,
      inputPer1M: 2.0,
      outputPer1M: 10.0,
      cacheReadPer1M: 0.1,
    });
    expect(resolveModelRule('claude-opus-5.5').pattern).toBe('claude-opus-5-5');
    expect(resolveModelRule('claude-sonnet-5.5').pattern).toBe('claude-sonnet-5-5');
  });

  it('falls back to FALLBACK_MODEL_RULE for unlisted models', () => {
    expect(resolveModelRule('gpt-5')).toBe(FALLBACK_MODEL_RULE);
    expect(resolveModelRule('claude-sonnet-4')).toBe(FALLBACK_MODEL_RULE);
    expect(resolveModelRule('unknown-model')).toBe(FALLBACK_MODEL_RULE);
  });

  it('prefers custom rules over default rules', () => {
    const rule = resolveModelRule('gemini-4-neon-medium', [
      {
        pattern: 'gemini-4-neon',
        contextLimit: 500_000,
        inputPer1M: 9.0,
        outputPer1M: 18.0,
        cacheReadPer1M: 1.0,
      },
    ]);
    expect(rule.contextLimit).toBe(500_000);
    expect(rule.inputPer1M).toBe(9.0);
  });

  it('applies word-boundary matching to short custom patterns like o3', () => {
    const customRules = [
      {
        pattern: 'o3',
        contextLimit: 300_000,
        inputPer1M: 9.0,
        outputPer1M: 18.0,
        cacheReadPer1M: 0.9,
      },
    ];
    expect(resolveModelRule('openai/o3-high', customRules).contextLimit).toBe(
      300_000
    );
    expect(resolveModelRule('audio3', customRules)).toBe(FALLBACK_MODEL_RULE);
  });

  it('matches custom Claude, Gemini, and GPT patterns bidirectionally between dotted and hyphenated versions', () => {
    const customRules = [
      {
        pattern: 'claude-3.5-sonnet',
        contextLimit: 200_000,
        inputPer1M: 9.0,
        outputPer1M: 27.0,
        cacheReadPer1M: 0.9,
      },
      {
        pattern: 'gemini-2.5-pro',
        contextLimit: 1_000_000,
        inputPer1M: 1.25,
        outputPer1M: 10.0,
        cacheReadPer1M: 0.31,
      },
      {
        pattern: 'gpt-4.1-mini',
        contextLimit: 1_047_576,
        inputPer1M: 0.4,
        outputPer1M: 1.6,
        cacheReadPer1M: 0.1,
      },
    ];
    expect(resolveModelRule('claude-3-5-sonnet-20241022', customRules).inputPer1M).toBe(
      9.0
    );
    expect(resolveModelRule('claude-3.5-sonnet', customRules).inputPer1M).toBe(9.0);
    expect(resolveModelRule('gemini-2-5-pro', customRules).pattern).toBe('gemini-2.5-pro');
    expect(resolveModelRule('gpt-4-1-mini', customRules).pattern).toBe('gpt-4.1-mini');
  });

  it('calculates turn cost accurately', () => {
    const rule = resolveModelRule('gemini-4-neon-medium');
    const cost = calculateTurnCost(1_000_000, 500_000, 2_000_000, rule);
    // 3.0 + 7.5 + 0.3 = 10.8
    expect(cost).toBeCloseTo(10.8, 5);
  });
});
