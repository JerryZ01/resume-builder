import { NextResponse } from 'next/server';
import { callClaude } from '@/lib/ai/client';
import { SUGGEST_SYSTEM_PROMPT, buildSuggestUserPrompt } from '@/lib/ai/prompts';

interface SuggestResult {
  suggestions: string[];
}

export async function POST(request: Request) {
  const body = await request.json();
  const { text } = body;

  if (!text || typeof text !== 'string') {
    return NextResponse.json(
      { success: false, error: 'text 参数必填且为字符串' },
      { status: 400 },
    );
  }

  const result = await callClaude<SuggestResult>(
    SUGGEST_SYSTEM_PROMPT,
    buildSuggestUserPrompt(text),
    (responseText) => {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('AI 返回格式异常，无法解析 JSON');
      return JSON.parse(jsonMatch[0]);
    },
  );

  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }

  return NextResponse.json({ success: true, data: result.data });
}
