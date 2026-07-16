import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AIPanel } from '../AIPanel';
import { useResumeStore } from '@/store/resume-store';
import type { ResumeData } from '@/types/resume';

afterEach(cleanup);

const mockResume: ResumeData = {
  id: 'resume-1',
  name: '测试简历',
  templateId: 'modern-simple',
  theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' },
  sections: [],
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

describe('AIPanel', () => {
  beforeEach(() => {
    useResumeStore.setState({
      currentResume: mockResume,
      aiPanelOpen: true,
      aiActiveTab: 'optimize',
    });
  });

  it('关闭状态不渲染', () => {
    useResumeStore.setState({ aiPanelOpen: false });
    const { container } = render(<AIPanel />);
    expect(container.innerHTML).toBe('');
  });

  it('打开状态渲染标题和 Tab', () => {
    render(<AIPanel />);
    expect(screen.getByText('AI 助手')).toBeDefined();
    expect(screen.getByText('描述优化')).toBeDefined();
    expect(screen.getByText('JD 匹配')).toBeDefined();
    expect(screen.getByText('措辞建议')).toBeDefined();
    expect(screen.getByText('求职信')).toBeDefined();
  });

  it('点击 Tab 调用 setAIActiveTab', () => {
    const setAIActiveTab = vi.fn();
    useResumeStore.setState({ setAIActiveTab: () => setAIActiveTab() });
    render(<AIPanel />);
    fireEvent.click(screen.getByText('JD 匹配'));
    expect(setAIActiveTab).toHaveBeenCalled();
  });

  it('点击关闭按钮调用 toggleAIPanel', () => {
    const toggleAIPanel = vi.fn();
    useResumeStore.setState({ toggleAIPanel: () => toggleAIPanel() });
    render(<AIPanel />);
    // The close button is an SVG inside a button next to the title
    const closeButton = screen.getByText('AI 助手').parentElement?.querySelector('button');
    if (closeButton) fireEvent.click(closeButton);
    expect(toggleAIPanel).toHaveBeenCalled();
  });

  it('默认 Tab 渲染 OptimizeTab 内容', () => {
    useResumeStore.setState({ aiActiveTab: 'optimize' });
    render(<AIPanel />);
    expect(screen.getByText('AI 润色')).toBeDefined();
  });

  it('切换到求职信 Tab 渲染 CoverLetterTab 内容', () => {
    useResumeStore.setState({ aiActiveTab: 'cover-letter' });
    render(<AIPanel />);
    expect(screen.getByText('生成求职信')).toBeDefined();
  });
});
