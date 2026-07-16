'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableItemProps {
  id: string;
  children: React.ReactNode | ((props: { dragHandleProps: Record<string, unknown> }) => React.ReactNode);
}

export function SortableItem({ id, children }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      {typeof children === 'function'
        ? (children as (props: { dragHandleProps: Record<string, unknown> }) => React.ReactNode)({ dragHandleProps: listeners ?? {} })
        : children}
    </div>
  );
}
