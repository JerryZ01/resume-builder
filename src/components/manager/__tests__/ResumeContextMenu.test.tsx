import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ResumeContextMenu } from '../ResumeContextMenu';
import { useResumeStore } from '@/store/resume-store';
import type { ResumeData } from '@/types/resume';

afterEach(cleanup);

const resumes: ResumeData[] = [
  { id: 'r1', name: '简历A', templateId: 'modern-simple', theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' }, sections: [], createdAt: '2024-01-01', updatedAt: '2024-01-01' },
];

describe('ResumeContextMenu', () => {
  beforeEach(() => {
    useResumeStore.setState({
      resumes,
      applicationPanelOpen: false,
    });
  });

  it('渲染三个菜单按钮', () => {
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={() => {}} />);
    expect(screen.getByText('复制')).toBeDefined();
    expect(screen.getByText('重命名')).toBeDefined();
    expect(screen.getByText('删除')).toBeDefined();
  });

  it('点击复制调用 duplicateResume', async () => {
    const duplicateResume = vi.fn();
    const onClose = vi.fn();
    useResumeStore.setState({ duplicateResume: async () => duplicateResume() });
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={onClose} />);
    await fireEvent.click(screen.getByText('复制'));
    expect(duplicateResume).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('点击删除确认后调用 deleteResume', async () => {
    const deleteResume = vi.fn();
    const onClose = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    useResumeStore.setState({ deleteResume: async () => deleteResume() });
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={onClose} />);
    await fireEvent.click(screen.getByText('删除'));
    expect(deleteResume).toHaveBeenCalled();
  });

  it('点击删除取消后不调用 deleteResume', async () => {
    const deleteResume = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    useResumeStore.setState({ deleteResume: async () => deleteResume() });
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={() => {}} />);
    await fireEvent.click(screen.getByText('删除'));
    expect(deleteResume).not.toHaveBeenCalled();
  });

  it('点击重命名出现输入框', () => {
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={() => {}} />);
    fireEvent.click(screen.getByText('重命名'));
    const input = document.querySelector('input');
    expect(input).toBeDefined();
    expect(input?.value).toBe('简历A');
  });

  it('重命名输入后按 Enter 调用 renameResume', async () => {
    const renameResume = vi.fn();
    const onClose = vi.fn();
    useResumeStore.setState({ renameResume: async () => renameResume() });
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={onClose} />);
    fireEvent.click(screen.getByText('重命名'));
    const input = document.querySelector('input')!;
    fireEvent.change(input, { target: { value: '新名称' } });
    await fireEvent.keyDown(input, { key: 'Enter' });
    expect(renameResume).toHaveBeenCalled();
  });

  it('重命名按 Escape 取消', async () => {
    const renameResume = vi.fn();
    const onClose = vi.fn();
    useResumeStore.setState({ renameResume: async () => renameResume() });
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={onClose} />);
    fireEvent.click(screen.getByText('重命名'));
    const input = document.querySelector('input')!;
    await fireEvent.keyDown(input, { key: 'Escape' });
    expect(renameResume).not.toHaveBeenCalled();
  });

  it('点击外部关闭菜单', () => {
    const onClose = vi.fn();
    render(<ResumeContextMenu resumeId="r1" x={100} y={100} onClose={onClose} />);
    fireEvent(document, new MouseEvent('click'));
    expect(onClose).toHaveBeenCalled();
  });
});
