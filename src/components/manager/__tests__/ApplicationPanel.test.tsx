import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ApplicationPanel } from '../ApplicationPanel';
import { useResumeStore } from '@/store/resume-store';
import type { ApplicationData } from '@/types/resume';

afterEach(cleanup);

const apps: ApplicationData[] = [
  { id: 'a1', resumeId: 'r1', company: 'A公司', position: '工程师', date: '2024-01-01', status: 'pending', notes: '备注1' },
  { id: 'a2', resumeId: 'r1', company: 'B公司', position: '设计师', date: '2024-01-02', status: 'interview', notes: '' },
];

describe('ApplicationPanel', () => {
  beforeEach(() => {
    useResumeStore.setState({
      currentResumeId: 'r1',
      applications: [],
      applicationPanelOpen: true,
    });
  });

  it('关闭状态不渲染', () => {
    useResumeStore.setState({ applicationPanelOpen: false });
    const { container } = render(<ApplicationPanel />);
    expect(container.innerHTML).toBe('');
  });

  it('打开状态渲染标题和按钮', () => {
    render(<ApplicationPanel />);
    expect(screen.getByText('投递记录')).toBeDefined();
    expect(screen.getByText('+ 添加投递记录')).toBeDefined();
  });

  it('打开时加载记录', () => {
    const loadApplications = vi.fn();
    useResumeStore.setState({ loadApplications: async () => loadApplications() });
    render(<ApplicationPanel />);
    expect(loadApplications).toHaveBeenCalled();
  });

  it('空列表显示提示', () => {
    useResumeStore.setState({ applications: [] });
    render(<ApplicationPanel />);
    expect(screen.getByText('暂无投递记录')).toBeDefined();
  });

  it('有记录列表显示公司名和状态', () => {
    useResumeStore.setState({ applications: apps });
    render(<ApplicationPanel />);
    expect(screen.getByText('A公司')).toBeDefined();
    expect(screen.getByText('B公司')).toBeDefined();
    expect(screen.getByText('待回复')).toBeDefined();
    expect(screen.getByText('面试中')).toBeDefined();
  });

  it('点击新增显示表单', () => {
    render(<ApplicationPanel />);
    fireEvent.click(screen.getByText('+ 添加投递记录'));
    expect(screen.getByText('添加')).toBeDefined();
  });

  it('点击编辑显示表单', () => {
    useResumeStore.setState({ applications: apps });
    render(<ApplicationPanel />);
    const editButtons = screen.getAllByText('编辑');
    fireEvent.click(editButtons[0]);
    expect(screen.getByText('保存')).toBeDefined();
  });

  it('点击删除弹出确认', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    useResumeStore.setState({ applications: apps });
    render(<ApplicationPanel />);
    const deleteButtons = screen.getAllByText('删除');
    fireEvent.click(deleteButtons[0]);
    expect(window.confirm).toHaveBeenCalled();
  });

  it('点击关闭按钮调用 toggleApplicationPanel', () => {
    const toggleApplicationPanel = vi.fn();
    useResumeStore.setState({ toggleApplicationPanel: () => toggleApplicationPanel() });
    render(<ApplicationPanel />);
    const closeBtn = screen.getByText('✕');
    fireEvent.click(closeBtn);
    expect(toggleApplicationPanel).toHaveBeenCalled();
  });
});
