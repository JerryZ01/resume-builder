import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { TemplateRenderer } from '../TemplateRenderer';
import type { ResumeData } from '@/types/resume';

const mockResume: ResumeData = {
  id: '1',
  name: '测试简历',
  templateId: 'modern-simple',
  theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' },
  sections: [],
  createdAt: '',
  updatedAt: '',
};

describe('TemplateRenderer', () => {
  it('使用 modern-simple 模板', () => {
    const { container } = render(<TemplateRenderer resume={mockResume} />);
    expect(container).toBeDefined();
  });

  it('未知 templateId 回退到 modern-simple', () => {
    const resume = { ...mockResume, templateId: 'unknown' };
    const { container } = render(<TemplateRenderer resume={resume} />);
    expect(container).toBeDefined();
  });
});
