import { NextResponse } from 'next/server';
import { callClaude } from '@/lib/ai/client';
import { JD_MATCH_SYSTEM_PROMPT, buildJdMatchUserPrompt } from '@/lib/ai/prompts';

interface JdMatchResult {
  score: number;
  missingKeywords: string[];
  suggestions: string[];
}

export async function POST(request: Request) {
  const body = await request.json();
  const { jd, resumeContent } = body;

  if (!jd || typeof jd !== 'string') {
    return NextResponse.json(
      { success: false, error: 'jd 参数必填且为字符串' },
      { status: 400 },
    );
  }
  if (!resumeContent || typeof resumeContent !== 'string') {
    return NextResponse.json(
      { success: false, error: 'resumeContent 参数必填且为字符串' },
      { status: 400 },
    );
  }

  const result = await callClaude<JdMatchResult>(
    JD_MATCH_SYSTEM_PROMPT,
    buildJdMatchUserPrompt(jd, resumeContent),
    (text) => {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('AI 返回格式异常，无法解析 JSON');
      return JSON.parse(jsonMatch[0]);
    },
  );

  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }

  return NextResponse.json({ success: true, data: result.data });
}
