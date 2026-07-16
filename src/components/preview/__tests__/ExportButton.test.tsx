import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ExportButton } from '../ExportButton';
import { useResumeStore } from '@/store/resume-store';

describe('ExportButton', () => {
  it('无简历时禁用', () => {
    useResumeStore.setState({ currentResume: null });
    render(<ExportButton />);
    const button = document.querySelector('button')!;
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
