'use client';

import { useState, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useResumeStore } from '@/store/resume-store';
import type { SectionType } from '@/types/resume';
import { DragOverlay } from './DragOverlay';

type ActiveSection = { id: string; type: SectionType; customTitle?: string };
type ActiveDescription = { id: string; text: string };

export function isDescriptionId(id: string): boolean {
  return id.startsWith('desc-');
}

interface DndContextWrapperProps {
  sectionIds: string[];
  children: React.ReactNode;
}

export function DndContextWrapper({ sectionIds, children }: DndContextWrapperProps) {
  const [activeSection, setActiveSection] = useState<ActiveSection | null>(null);
  const [activeDescription, setActiveDescription] = useState<ActiveDescription | null>(null);
  const reorderSections = useResumeStore((s) => s.reorderSections);
  const currentResume = useResumeStore((s) => s.currentResume);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const id = String(active.id);
    if (isDescriptionId(id)) {
      const text = (active.data.current as { text?: string })?.text ?? '';
      setActiveDescription({ id, text });
    } else {
      const section = currentResume?.sections.find((s) => s.id === id);
      if (section) {
        setActiveSection({
          id,
          type: section.type,
          customTitle: section.type === 'custom'
            ? (section.data as { title: string }).title
            : undefined,
        });
      }
    }
  }, [currentResume]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveSection(null);
    setActiveDescription(null);

    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    if (!isDescriptionId(activeId)) {
      const oldIndex = sectionIds.indexOf(activeId);
      const newIndex = sectionIds.indexOf(overId);
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const newOrder = [...sectionIds];
        newOrder.splice(oldIndex, 1);
        newOrder.splice(newIndex, 0, activeId);
        reorderSections(newOrder);
      }
    }
  }, [sectionIds, reorderSections]);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={sectionIds} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
      <DragOverlay activeSection={activeSection} activeDescription={activeDescription} />
    </DndContext>
  );
}
