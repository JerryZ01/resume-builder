import { NextResponse } from 'next/server';
import { callClaude } from '@/lib/ai/client';
import { OPTIMIZE_SYSTEM_PROMPT, buildOptimizeUserPrompt } from '@/lib/ai/prompts';

export async function POST(request: Request) {
  const body = await request.json();
  const { description, jobDirection } = body;

  if (!description || typeof description !== 'string') {
    return NextResponse.json(
      { success: false, error: 'description 参数必填且为字符串' },
      { status: 400 },
    );
  }

  const result = await callClaude<string>(
    OPTIMIZE_SYSTEM_PROMPT,
    buildOptimizeUserPrompt(description, jobDirection),
    (text) => text,
  );

  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }

  return NextResponse.json({ success: true, data: { optimized: result.data } });
}
