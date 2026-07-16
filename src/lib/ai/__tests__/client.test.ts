import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockCreate = vi.fn();

vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
    },
  };
});

import { callClaude } from '../client';

describe('callClaude', () => {
  const originalApiKey = process.env.ANTHROPIC_API_KEY;

  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    mockCreate.mockReset();
  });

  afterEach(() => {
    if (originalApiKey) {
      process.env.ANTHROPIC_API_KEY = originalApiKey;
    } else {
      delete process.env.ANTHROPIC_API_KEY;
    }
  });

  it('正常调用返回成功结果', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: '{"score":85,"missingKeywords":[],"suggestions":[]}' }],
    });

    const result = await callClaude(
      'system prompt',
      'user message',
      (text) => JSON.parse(text),
    );

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ score: 85, missingKeywords: [], suggestions: [] });
  });

  it('API Key 缺失时返回错误', async () => {
    delete process.env.ANTHROPIC_API_KEY;

    const result = await callClaude('system', 'user', (t) => t);

    expect(result.success).toBe(false);
    expect(result.error).toContain('ANTHROPIC_API_KEY 未配置');
  });

  it('API 调用失败时返回错误', async () => {
    mockCreate.mockRejectedValue(new Error('API error message'));

    const result = await callClaude('system', 'user', (t) => t);

    expect(result.success).toBe(false);
    expect(result.error).toBe('API error message');
  });

  it('parseResponse 抛出异常时返回错误', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'not valid json' }],
    });

    const result = await callClaude('system', 'user', (text) => {
      throw new Error('解析错误: ' + text);
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('解析错误');
  });
});
