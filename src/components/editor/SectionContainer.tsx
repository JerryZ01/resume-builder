'use client';

import { useResumeStore } from '@/store/resume-store';
type SectionType = import('@/types/resume').SectionType;

const SECTION_TITLES: Record<SectionType, string> = {
  personal: '个人信息',
  education: '教育经历',
  work: '工作经历',
  project: '项目经历',
  skill: '技能',
  award: '奖项',
  certificate: '证书',
  summary: '摘要',
  custom: '自定义',
};

interface SectionContainerProps {
  sectionId: string;
  sectionType: SectionType;
  customTitle?: string;
  visible: boolean;
  dragHandleProps?: Record<string, unknown>;
  children: React.ReactNode;
}

export function SectionContainer({
  sectionId, sectionType, customTitle, visible, dragHandleProps, children,
}: SectionContainerProps) {
  const collapsed = useResumeStore((s) => s.collapsedSections.has(sectionId));
  const toggleCollapsed = useResumeStore((s) => s.toggleCollapsed);
  const toggleVisibility = useResumeStore((s) => s.toggleSectionVisibility);
  const removeSection = useResumeStore((s) => s.removeSection);

  const isCollapsed = collapsed;
  const title = customTitle || SECTION_TITLES[sectionType];
  const canDelete = sectionType !== 'personal';

  return (
    <div className={`border border-gray-200 rounded-lg mb-3 ${!visible ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-t-lg">
        <div className="flex items-center gap-2">
          {dragHandleProps && (
            <span
              className="cursor-grab text-gray-400 hover:text-gray-600 active:cursor-grabbing text-sm"
              {...dragHandleProps}
            >
              ⠿
            </span>
          )}
          <button
            className="flex items-center gap-2 text-sm font-medium text-gray-800 hover:text-blue-600"
            onClick={() => toggleCollapsed(sectionId)}
          >
            <span className={`transition-transform ${isCollapsed ? '' : 'rotate-90'}`}>&#9654;</span>
            {title}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="text-xs text-gray-500 hover:text-gray-700"
            onClick={() => toggleVisibility(sectionId)}
            title={visible ? '隐藏此模块' : '显示此模块'}
          >
            {visible ? '👁' : '👁‍🗨'}
          </button>
          {canDelete && (
            <button
              className="text-xs text-red-400 hover:text-red-600"
              onClick={() => removeSection(sectionId)}
              title="删除此模块"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      {!isCollapsed && visible && (
        <div className="px-3 py-3">
          {children}
        </div>
      )}
    </div>
  );
}
