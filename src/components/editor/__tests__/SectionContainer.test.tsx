import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { SectionContainer } from '../SectionContainer';
import { useResumeStore } from '@/store/resume-store';

afterEach(cleanup);

describe('SectionContainer', () => {
  beforeEach(() => {
    useResumeStore.setState({
      collapsedSections: new Set(),
      currentResume: null,
    });
  });

  it('渲染标题', () => {
    render(
      <SectionContainer sectionId="s1" sectionType="education" visible={true}>
        <div>内容</div>
      </SectionContainer>
    );
    expect(screen.getByText('教育经历')).toBeDefined();
  });

  it('点击标题折叠', () => {
    render(
      <SectionContainer sectionId="s1" sectionType="work" visible={true}>
        <div>工作内容</div>
      </SectionContainer>
    );
    fireEvent.click(screen.getByText('工作经历'));
    expect(useResumeStore.getState().collapsedSections.has('s1')).toBe(true);
  });

  it('personal 不可删除', () => {
    render(
      <SectionContainer sectionId="s1" sectionType="personal" visible={true}>
        <div>内容</div>
      </SectionContainer>
    );
    expect(screen.queryByTitle('删除此模块')).toBeNull();
  });

  it('不可见状态添加 opacity-50', () => {
    const { container } = render(
      <SectionContainer sectionId="s1" sectionType="skill" visible={false}>
        <div>内容</div>
      </SectionContainer>
    );
    const firstChild = container.firstChild as HTMLElement;
    expect(firstChild.className).toContain('opacity-50');
  });
});
