import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { ImportExportButtons } from '../ImportExportButtons';
import { useResumeStore } from '@/store/resume-store';

afterEach(cleanup);

describe('ImportExportButtons', () => {
  it('渲染导入和导出按钮', () => {
    useResumeStore.setState({ currentResumeId: 'r1' });
    render(<ImportExportButtons />);
    expect(screen.getByText('导入')).toBeDefined();
    expect(screen.getByText('导出')).toBeDefined();
  });

  it('无当前简历时导出按钮 disabled', () => {
    useResumeStore.setState({ currentResumeId: null });
    render(<ImportExportButtons />);
    const exportBtn = screen.getByText('导出');
    expect(exportBtn.hasAttribute('disabled')).toBe(true);
  });

  it('有当前简历时导出按钮可点击', () => {
    useResumeStore.setState({ currentResumeId: 'r1' });
    render(<ImportExportButtons />);
    const exportBtn = screen.getByText('导出');
    expect(exportBtn.hasAttribute('disabled')).toBe(false);
  });
});
