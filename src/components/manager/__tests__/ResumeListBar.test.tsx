import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ResumeListBar } from '../ResumeListBar';
import { useResumeStore } from '@/store/resume-store';
import type { ResumeData } from '@/types/resume';

afterEach(cleanup);

const resumes: ResumeData[] = [
  { id: 'r1', name: '简历A', templateId: 'modern-simple', theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' }, sections: [], createdAt: '2024-01-01', updatedAt: '2024-01-01' },
  { id: 'r2', name: '简历B', templateId: 'modern-simple', theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' }, sections: [], createdAt: '2024-01-02', updatedAt: '2024-01-02' },
];

describe('ResumeListBar', () => {
  beforeEach(() => {
    useResumeStore.setState({
      resumes: [],
      currentResumeId: null,
      applicationPanelOpen: false,
    });
  });

  it('空简历列表渲染新建和投递记录按钮', () => {
    render(<ResumeListBar />);
    expect(screen.getByText('+ 新建')).toBeDefined();
    expect(screen.getByText('投递记录')).toBeDefined();
  });

  it('多份简历渲染标签页', () => {
    useResumeStore.setState({ resumes, currentResumeId: 'r1' });
    render(<ResumeListBar />);
    expect(screen.getByText('简历A')).toBeDefined();
    expect(screen.getByText('简历B')).toBeDefined();
  });

  it('当前选中高亮', () => {
    useResumeStore.setState({ resumes, currentResumeId: 'r1' });
    render(<ResumeListBar />);
    const tab = screen.getByText('简历A');
    expect(tab.className).toContain('bg-white');
  });

  it('点击标签页调用 loadResume', () => {
    const loadResume = vi.fn();
    useResumeStore.setState({ resumes, currentResumeId: 'r1', loadResume: () => loadResume() });
    render(<ResumeListBar />);
    fireEvent.click(screen.getByText('简历B'));
    expect(loadResume).toHaveBeenCalled();
  });

  it('点击新建按钮调用 createResume', () => {
    const createResume = vi.fn();
    useResumeStore.setState({ createResume: () => createResume() });
    render(<ResumeListBar />);
    fireEvent.click(screen.getByText('+ 新建'));
    expect(createResume).toHaveBeenCalled();
  });

  it('点击投递记录按钮调用 toggleApplicationPanel', () => {
    const toggleApplicationPanel = vi.fn();
    useResumeStore.setState({ toggleApplicationPanel: () => toggleApplicationPanel() });
    render(<ResumeListBar />);
    fireEvent.click(screen.getByText('投递记录'));
    expect(toggleApplicationPanel).toHaveBeenCalled();
  });
});
