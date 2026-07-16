'use client';

import { DragOverlay as DndDragOverlay } from '@dnd-kit/core';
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

interface DragOverlayProps {
  activeSection: { id: string; type: SectionType; customTitle?: string } | null;
  activeDescription: { id: string; text: string } | null;
}

export function DragOverlay({ activeSection, activeDescription }: DragOverlayProps) {
  return (
    <DndDragOverlay dropAnimation={null}>
      {activeSection && (
        <div className="bg-white border border-blue-300 rounded-lg px-4 py-2 shadow-lg text-sm font-medium text-blue-700">
          {activeSection.customTitle || SECTION_TITLES[activeSection.type]}
        </div>
      )}
      {activeDescription && (
        <div className="bg-white border border-blue-300 rounded px-3 py-1 shadow text-sm text-gray-700">
          {activeDescription.text || '空描述'}
        </div>
      )}
    </DndDragOverlay>
  );
}
