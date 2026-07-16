import { useState, useCallback } from 'react';

interface AIState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useAI<T>() {
  const [state, setState] = useState<AIState<T>>({
    data: null,
    loading: false,
    error: null,
  });

  const execute = useCallback(async (url: string, body: Record<string, unknown>): Promise<T | null> => {
    setState({ data: null, loading: true, error: null });
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setState({ data: null, loading: false, error: json.error || `请求失败: ${res.status}` });
        return null;
      }
      if (!json.success) {
        setState({ data: null, loading: false, error: json.error || 'AI 调用失败' });
        return null;
      }
      setState({ data: json.data, loading: false, error: null });
      return json.data as T;
    } catch (e) {
      const message = e instanceof Error ? e.message : '网络错误';
      setState({ data: null, loading: false, error: message });
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    setState({ data: null, loading: false, error: null });
  }, []);

  return { ...state, execute, reset };
}

interface OptimizeResult {
  optimized: string;
}

export function useOptimize() {
  const ai = useAI<OptimizeResult>();
  const optimize = useCallback(
    (description: string, jobDirection?: string) =>
      ai.execute('/api/ai/optimize', { description, jobDirection }),
    [ai.execute],
  );
  return { ...ai, optimize };
}

interface JdMatchResult {
  score: number;
  missingKeywords: string[];
  suggestions: string[];
}

export function useJdMatch() {
  const ai = useAI<JdMatchResult>();
  const analyze = useCallback(
    (jd: string, resumeContent: string) =>
      ai.execute('/api/ai/jd-match', { jd, resumeContent }),
    [ai.execute],
  );
  return { ...ai, analyze };
}

interface SuggestResult {
  suggestions: string[];
}

export function useSuggest() {
  const ai = useAI<SuggestResult>();
  const suggest = useCallback(
    (text: string) => ai.execute('/api/ai/suggest', { text }),
    [ai.execute],
  );
  return { ...ai, suggest };
}

interface CoverLetterResult {
  coverLetter: string;
}

export function useCoverLetter() {
  const ai = useAI<CoverLetterResult>();
  const generate = useCallback(
    (resumeContent: string, jd: string) =>
      ai.execute('/api/ai/cover-letter', { resumeContent, jd }),
    [ai.execute],
  );
  return { ...ai, generate };
}
