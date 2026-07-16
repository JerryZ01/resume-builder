import Anthropic from '@anthropic-ai/sdk';

const getClient = (): Anthropic => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY 未配置，请在 .env.local 中设置');
  }
  return new Anthropic({ apiKey });
};

export interface AIResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function callClaude<T>(
  systemPrompt: string,
  userMessage: string,
  parseResponse: (text: string) => T,
): Promise<AIResult<T>> {
  try {
    const client = getClient();
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });
    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');
    const data = parseResponse(text);
    return { success: true, data };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI 调用失败';
    return { success: false, error: message };
  }
}
