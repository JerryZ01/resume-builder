import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PersonalForm } from '../sections/PersonalForm';
import { SummaryForm } from '../sections/SummaryForm';
import type { PersonalData, SummaryData } from '@/types/resume';

describe('PersonalForm', () => {
  it('渲染 7 个输入框', () => {
    const data: PersonalData = { name: '', phone: '', email: '', location: '', website: '', github: '', linkedin: '' };
    render(<PersonalForm sectionId="s1" data={data} />);
    expect(screen.getByText('姓名')).toBeDefined();
    expect(screen.getByText('电话')).toBeDefined();
    expect(screen.getByText('邮箱')).toBeDefined();
    expect(screen.getByText('所在地')).toBeDefined();
    expect(screen.getByText('网站')).toBeDefined();
    expect(screen.getByText('GitHub')).toBeDefined();
    expect(screen.getByText('LinkedIn')).toBeDefined();
  });
});

describe('SummaryForm', () => {
  it('渲染摘要输入框', () => {
    const data: SummaryData = { content: '测试摘要' };
    render(<SummaryForm sectionId="s1" data={data} />);
    expect(screen.getByText('个人摘要')).toBeDefined();
  });
});
