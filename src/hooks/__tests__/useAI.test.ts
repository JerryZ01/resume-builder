import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAI, useOptimize, useJdMatch, useSuggest, useCoverLetter } from '../useAI';

describe('useAI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('execute 正常调用返回数据', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { optimized: '优化结果' } }),
    } as Response);

    const { result } = renderHook(() => useAI<{ optimized: string }>());
    let data: unknown;
    await act(async () => {
      data = await result.current.execute('/api/ai/optimize', { description: 'test' });
    });

    expect(data).toEqual({ optimized: '优化结果' });
    expect(result.current.data).toEqual({ optimized: '优化结果' });
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('execute HTTP 错误返回错误', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ error: 'AI 调用失败' }),
    } as Response);

    const { result } = renderHook(() => useAI());
    await act(async () => {
      await result.current.execute('/api/ai/test', {});
    });

    expect(result.current.error).toBe('AI 调用失败');
    expect(result.current.data).toBeNull();
  });

  it('execute 网络异常返回错误', async () => {
    vi.spyOn(global, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useAI());
    await act(async () => {
      await result.current.execute('/api/ai/test', {});
    });

    expect(result.current.error).toBe('Failed to fetch');
  });

  it('execute API 返回 success=false 返回错误', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: false, error: 'API Key 未配置' }),
    } as Response);

    const { result } = renderHook(() => useAI());
    await act(async () => {
      await result.current.execute('/api/ai/test', {});
    });

    expect(result.current.error).toBe('API Key 未配置');
  });

  it('reset 清除状态', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { result: 'ok' } }),
    } as Response);

    const { result } = renderHook(() => useAI<{ result: string }>());
    await act(async () => {
      await result.current.execute('/api/test', {});
    });
    expect(result.current.data).toEqual({ result: 'ok' });

    act(() => {
      result.current.reset();
    });
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });
});

describe('useOptimize', () => {
  it('调用 optimize 时 URL 为 /api/ai/optimize', async () => {
    const mockFetch = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { optimized: '结果' } }),
    } as Response);

    const { result } = renderHook(() => useOptimize());
    await act(async () => {
      await result.current.optimize('描述文本', '前端');
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/ai/optimize',
      expect.objectContaining({
        body: JSON.stringify({ description: '描述文本', jobDirection: '前端' }),
      }),
    );
  });
});

describe('useJdMatch', () => {
  it('调用 analyze 时 URL 为 /api/ai/jd-match', async () => {
    const mockFetch = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { score: 80, missingKeywords: [], suggestions: [] } }),
    } as Response);

    const { result } = renderHook(() => useJdMatch());
    await act(async () => {
      await result.current.analyze('JD', '简历');
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/ai/jd-match',
      expect.objectContaining({
        body: JSON.stringify({ jd: 'JD', resumeContent: '简历' }),
      }),
    );
  });
});

describe('useSuggest', () => {
  it('调用 suggest 时 URL 为 /api/ai/suggest', async () => {
    const mockFetch = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { suggestions: [] } }),
    } as Response);

    const { result } = renderHook(() => useSuggest());
    await act(async () => {
      await result.current.suggest('文本');
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/ai/suggest',
      expect.objectContaining({
        body: JSON.stringify({ text: '文本' }),
      }),
    );
  });
});

describe('useCoverLetter', () => {
  it('调用 generate 时 URL 为 /api/ai/cover-letter', async () => {
    const mockFetch = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { coverLetter: '信件' } }),
    } as Response);

    const { result } = renderHook(() => useCoverLetter());
    await act(async () => {
      await result.current.generate('简历', 'JD');
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/ai/cover-letter',
      expect.objectContaining({
        body: JSON.stringify({ resumeContent: '简历', jd: 'JD' }),
      }),
    );
  });
});
