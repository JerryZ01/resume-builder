import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ThemePanel } from '../ThemePanel';
import { TemplateSelector } from '../TemplateSelector';
import { AIButton } from '../AIButton';
import { ExportPDFButton } from '../ExportPDFButton';
import { Toolbar } from '../Toolbar';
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

describe('ThemePanel', () => {
  beforeEach(() => {
    useResumeStore.setState({
      currentResume: mockResume,
      aiPanelOpen: false,
    });
  });

  it('open=false 时不渲染任何内容', () => {
    const { container } = render(<ThemePanel open={false} onClose={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('open=true + theme 存在时渲染配色/间距/字体三个分组', () => {
    render(<ThemePanel open={true} onClose={() => {}} />);
    expect(screen.getByText('配色')).toBeDefined();
    expect(screen.getByText('间距')).toBeDefined();
    expect(screen.getByText('字体')).toBeDefined();
  });

  it('点击配色色块调用 updateTheme', () => {
    const updateTheme = vi.fn();
    useResumeStore.setState({ updateTheme: () => updateTheme() });
    render(<ThemePanel open={true} onClose={() => {}} />);
    const colorButtons = screen.getAllByTitle(/色$/);
    fireEvent.click(colorButtons[1]);
    expect(updateTheme).toHaveBeenCalled();
  });

  it('点击间距按钮调用 updateTheme', () => {
    const updateTheme = vi.fn();
    useResumeStore.setState({ updateTheme: () => updateTheme() });
    render(<ThemePanel open={true} onClose={() => {}} />);
    fireEvent.click(screen.getByText('紧凑'));
    expect(updateTheme).toHaveBeenCalled();
  });

  it('点击字体按钮调用 updateTheme', () => {
    const updateTheme = vi.fn();
    useResumeStore.setState({ updateTheme: () => updateTheme() });
    render(<ThemePanel open={true} onClose={() => {}} />);
    fireEvent.click(screen.getByText('衬线'));
    expect(updateTheme).toHaveBeenCalled();
  });
});

describe('TemplateSelector', () => {
  beforeEach(() => {
    useResumeStore.setState({
      currentResume: mockResume,
      aiPanelOpen: false,
    });
  });

  it('渲染时显示当前模板名称', () => {
    render(<TemplateSelector />);
    expect(screen.getByText('现代简约')).toBeDefined();
  });

  it('点击按钮展开下拉菜单', () => {
    render(<TemplateSelector />);
    fireEvent.click(screen.getByText('现代简约'));
    expect(screen.getByText('商务经典')).toBeDefined();
    expect(screen.getByText('创意强调')).toBeDefined();
  });

  it('点击模板选项调用 updateTemplateId', () => {
    const updateTemplateId = vi.fn();
    useResumeStore.setState({ updateTemplateId: () => updateTemplateId() });
    render(<TemplateSelector />);
    fireEvent.click(screen.getByText('现代简约'));
    fireEvent.click(screen.getByText('商务经典'));
    expect(updateTemplateId).toHaveBeenCalled();
  });
});

describe('AIButton', () => {
  beforeEach(() => {
    useResumeStore.setState({
      currentResume: null,
      aiPanelOpen: false,
    });
  });

  it('渲染时显示 AI 助手文本', () => {
    render(<AIButton />);
    expect(screen.getByText('AI 助手')).toBeDefined();
  });

  it('点击调用 toggleAIPanel', () => {
    const toggleAIPanel = vi.fn();
    useResumeStore.setState({ toggleAIPanel: () => toggleAIPanel() });
    render(<AIButton />);
    fireEvent.click(screen.getByText('AI 助手'));
    expect(toggleAIPanel).toHaveBeenCalled();
  });

  it('aiPanelOpen=true 时按钮包含紫色高亮样式', () => {
    useResumeStore.setState({ aiPanelOpen: true });
    render(<AIButton />);
    const button = screen.getByText('AI 助手').closest('button')!;
    expect(button.className).toContain('bg-purple-100');
  });
});

describe('ExportPDFButton', () => {
  it('渲染 ExportButton 组件', () => {
    // ExportButton requires PDF context, just verify component renders without crash
    const { container } = render(<ExportPDFButton />);
    expect(container).toBeDefined();
  });
});

describe('Toolbar', () => {
  beforeEach(() => {
    useResumeStore.setState({
      currentResume: mockResume,
      aiPanelOpen: false,
    });
  });

  it('渲染 Logo 文本', () => {
    render(<Toolbar />);
    expect(screen.getByText('简历构建器')).toBeDefined();
  });

  it('渲染 TemplateSelector、排版调整按钮、AIButton、ExportPDFButton', () => {
    render(<Toolbar />);
    expect(screen.getByText('现代简约')).toBeDefined();
    expect(screen.getByText('排版调整')).toBeDefined();
    expect(screen.getByText('AI 助手')).toBeDefined();
  });

  it('点击排版调整按钮切换 ThemePanel 显示', () => {
    render(<Toolbar />);
    // Initially ThemePanel is hidden
    expect(screen.queryByText('配色')).toBeNull();
    // Click to open
    fireEvent.click(screen.getByText('排版调整'));
    expect(screen.getByText('配色')).toBeDefined();
    // Click again to close
    fireEvent.click(screen.getByText('排版调整'));
    expect(screen.queryByText('配色')).toBeNull();
  });
});
