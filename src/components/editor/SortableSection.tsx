'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SectionContainer } from './SectionContainer';
type SectionType = import('@/types/resume').SectionType;

interface SortableSectionProps {
  sectionId: string;
  sectionType: SectionType;
  customTitle?: string;
  visible: boolean;
  children: React.ReactNode;
}

export function SortableSection({
  sectionId, sectionType, customTitle, visible, children,
}: SortableSectionProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sectionId });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <SectionContainer
        sectionId={sectionId}
        sectionType={sectionType}
        customTitle={customTitle}
        visible={visible}
        dragHandleProps={listeners}
      >
        {children}
      </SectionContainer>
    </div>
  );
}
