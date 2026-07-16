import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/ai/client', () => ({
  callClaude: vi.fn(),
}));

import { callClaude } from '@/lib/ai/client';
import { POST as optimizePost } from '../optimize/route';
import { POST as jdMatchPost } from '../jd-match/route';
import { POST as suggestPost } from '../suggest/route';
import { POST as coverLetterPost } from '../cover-letter/route';

const mockCallClaude = callClaude as vi.MockedFunction<typeof callClaude>;

function mockRequest(body: Record<string, unknown>): Request {
  return new Request('http://localhost/api/ai/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('optimize route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正常请求返回优化结果', async () => {
    mockCallClaude.mockResolvedValue({
      success: true,
      data: '主导前端架构设计，实现组件化开发体系',
    });
    const res = await optimizePost(mockRequest({ description: '负责前端开发' }));
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.optimized).toBe('主导前端架构设计，实现组件化开发体系');
  });

  it('缺少 description 返回 400', async () => {
    const res = await optimizePost(mockRequest({}));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBeDefined();
  });

  it('description 非字符串返回 400', async () => {
    const res = await optimizePost(mockRequest({ description: 123 }));
    expect(res.status).toBe(400);
  });

  it('AI 调用失败返回 500', async () => {
    mockCallClaude.mockResolvedValue({
      success: false,
      error: 'API error',
    });
    const res = await optimizePost(mockRequest({ description: 'test' }));
    expect(res.status).toBe(500);
  });
});

describe('jd-match route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正常请求返回匹配结果', async () => {
    mockCallClaude.mockResolvedValue({
      success: true,
      data: { score: 75, missingKeywords: ['React'], suggestions: ['补充 React 项目经验'] },
    });
    const res = await jdMatchPost(mockRequest({ jd: 'JD', resumeContent: '简历' }));
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.score).toBe(75);
  });

  it('缺少 jd 返回 400', async () => {
    const res = await jdMatchPost(mockRequest({ resumeContent: '简历' }));
    expect(res.status).toBe(400);
  });

  it('缺少 resumeContent 返回 400', async () => {
    const res = await jdMatchPost(mockRequest({ jd: 'JD' }));
    expect(res.status).toBe(400);
  });
});

describe('suggest route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正常请求返回建议', async () => {
    mockCallClaude.mockResolvedValue({
      success: true,
      data: { suggestions: ['主导项目开发', '推动项目落地'] },
    });
    const res = await suggestPost(mockRequest({ text: '做了项目' }));
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.suggestions).toHaveLength(2);
  });

  it('缺少 text 返回 400', async () => {
    const res = await suggestPost(mockRequest({}));
    expect(res.status).toBe(400);
  });
});

describe('cover-letter route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正常请求返回求职信', async () => {
    mockCallClaude.mockResolvedValue({
      success: true,
      data: '尊敬的招聘负责人...',
    });
    const res = await coverLetterPost(mockRequest({ resumeContent: '简历', jd: 'JD' }));
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.coverLetter).toContain('尊敬的招聘负责人');
  });

  it('缺少 resumeContent 返回 400', async () => {
    const res = await coverLetterPost(mockRequest({ jd: 'JD' }));
    expect(res.status).toBe(400);
  });

  it('缺少 jd 返回 400', async () => {
    const res = await coverLetterPost(mockRequest({ resumeContent: '简历' }));
    expect(res.status).toBe(400);
  });
});
