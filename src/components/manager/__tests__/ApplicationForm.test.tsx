import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ApplicationForm } from '../ApplicationForm';
import type { ApplicationData } from '@/types/resume';

afterEach(cleanup);

const existingApp: ApplicationData = {
  id: 'a1',
  resumeId: 'r1',
  company: 'A公司',
  position: '工程师',
  date: '2024-01-01',
  status: 'interview',
  notes: '备注',
};

describe('ApplicationForm', () => {
  it('新增模式渲染空表单和添加按钮', () => {
    render(<ApplicationForm resumeId="r1" onSubmit={() => {}} onCancel={() => {}} />);
    expect(screen.getByText('添加')).toBeDefined();
    expect(screen.getByText('公司 *')).toBeDefined();
  });

  it('编辑模式预填充数据和保存按钮', () => {
    render(<ApplicationForm resumeId="r1" initialData={existingApp} onSubmit={() => {}} onCancel={() => {}} />);
    expect(screen.getByText('保存')).toBeDefined();
    const companyInput = screen.getByDisplayValue('A公司');
    expect(companyInput).toBeDefined();
  });

  it('提交新增调用 onSubmit', () => {
    const onSubmit = vi.fn();
    render(<ApplicationForm resumeId="r1" onSubmit={onSubmit} onCancel={() => {}} />);
    // Fill required fields
    const inputs = screen.getAllByRole('textbox');
    fireEvent.change(inputs[0], { target: { value: '新公司' } });
    fireEvent.change(inputs[1], { target: { value: '新岗位' } });
    // Submit
    fireEvent.click(screen.getByText('添加'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('取消调用 onCancel', () => {
    const onCancel = vi.fn();
    render(<ApplicationForm resumeId="r1" onSubmit={() => {}} onCancel={onCancel} />);
    fireEvent.click(screen.getByText('取消'));
    expect(onCancel).toHaveBeenCalled();
  });
});
