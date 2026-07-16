import { describe, it, expect } from 'vitest';
import {
  OPTIMIZE_SYSTEM_PROMPT,
  buildOptimizeUserPrompt,
  JD_MATCH_SYSTEM_PROMPT,
  buildJdMatchUserPrompt,
  SUGGEST_SYSTEM_PROMPT,
  buildSuggestUserPrompt,
  COVER_LETTER_SYSTEM_PROMPT,
  buildCoverLetterUserPrompt,
} from '../prompts';

describe('buildOptimizeUserPrompt', () => {
  it('无 jobDirection 时不包含目标岗位方向', () => {
    const result = buildOptimizeUserPrompt('负责前端开发');
    expect(result).toContain('负责前端开发');
    expect(result).not.toContain('目标岗位方向');
  });

  it('有 jobDirection 时包含目标岗位方向', () => {
    const result = buildOptimizeUserPrompt('负责前端开发', '前端工程师');
    expect(result).toContain('负责前端开发');
    expect(result).toContain('目标岗位方向：前端工程师');
  });
});

describe('buildJdMatchUserPrompt', () => {
  it('包含 JD 和简历内容', () => {
    const result = buildJdMatchUserPrompt('JD内容', '简历内容');
    expect(result).toContain('JD内容');
    expect(result).toContain('简历内容');
  });
});

describe('buildSuggestUserPrompt', () => {
  it('包含原始文本', () => {
    const result = buildSuggestUserPrompt('做了项目');
    expect(result).toContain('做了项目');
  });
});

describe('buildCoverLetterUserPrompt', () => {
  it('包含简历和 JD', () => {
    const result = buildCoverLetterUserPrompt('简历', 'JD');
    expect(result).toContain('简历');
    expect(result).toContain('JD');
  });
});

describe('System Prompts', () => {
  it('OPTIMIZE_SYSTEM_PROMPT 包含关键指令', () => {
    expect(OPTIMIZE_SYSTEM_PROMPT).toContain('STAR');
    expect(OPTIMIZE_SYSTEM_PROMPT).toContain('动词开头');
  });

  it('JD_MATCH_SYSTEM_PROMPT 包含 JSON 输出指令', () => {
    expect(JD_MATCH_SYSTEM_PROMPT).toContain('JSON');
    expect(JD_MATCH_SYSTEM_PROMPT).toContain('score');
  });

  it('SUGGEST_SYSTEM_PROMPT 包含 JSON 输出指令', () => {
    expect(SUGGEST_SYSTEM_PROMPT).toContain('JSON');
    expect(SUGGEST_SYSTEM_PROMPT).toContain('suggestions');
  });

  it('COVER_LETTER_SYSTEM_PROMPT 包含求职信格式指令', () => {
    expect(COVER_LETTER_SYSTEM_PROMPT).toContain('尊敬的招聘负责人');
  });
});
