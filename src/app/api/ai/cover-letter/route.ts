import { NextResponse } from 'next/server';
import { callClaude } from '@/lib/ai/client';
import { COVER_LETTER_SYSTEM_PROMPT, buildCoverLetterUserPrompt } from '@/lib/ai/prompts';

export async function POST(request: Request) {
  const body = await request.json();
  const { resumeContent, jd } = body;

  if (!resumeContent || typeof resumeContent !== 'string') {
    return NextResponse.json(
      { success: false, error: 'resumeContent 参数必填且为字符串' },
      { status: 400 },
    );
  }
  if (!jd || typeof jd !== 'string') {
    return NextResponse.json(
      { success: false, error: 'jd 参数必填且为字符串' },
      { status: 400 },
    );
  }

  const result = await callClaude<string>(
    COVER_LETTER_SYSTEM_PROMPT,
    buildCoverLetterUserPrompt(resumeContent, jd),
    (text) => text,
  );

  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }

  return NextResponse.json({ success: true, data: { coverLetter: result.data } });
}
