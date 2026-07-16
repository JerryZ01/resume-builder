'use client';

import { FormField } from '../FormField';
import { useResumeStore } from '@/store/resume-store';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableItem } from '../SortableItem';
import type { WorkItem, SectionData } from '@/types/resume';
import { useState, useEffect, useRef } from 'react';

interface WorkFormProps {
  sectionId: string;
  data: WorkItem[];
}

const EMPTY_WORK: WorkItem = {
  company: '', position: '', startDate: '', endDate: '', descriptions: [''],
};

function DescInput({ value, onBlur }: { value: string; onBlur: (v: string) => void }) {
  const [local, setLocal] = useState(value);
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setLocal(value);
  }, [value]);

  return (
    <input
      className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onFocus={() => { focusedRef.current = true; }}
      onBlur={(e) => { focusedRef.current = false; if (e.target.value !== value) onBlur(e.target.value); }}
      placeholder="负责..."
    />
  );
}

export function WorkForm({ sectionId, data }: WorkFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const handleDescriptionDragEnd = (itemIndex: number) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const descIds = data[itemIndex].descriptions.map((_, di) => `desc-${sectionId}-${itemIndex}-${di}`);
    const oldIndex = descIds.indexOf(String(active.id));
    const newIndex = descIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const descriptions = [...data[itemIndex].descriptions];
    const [moved] = descriptions.splice(oldIndex, 1);
    descriptions.splice(newIndex, 0, moved);
    const items = [...data];
    items[itemIndex] = { ...items[itemIndex], descriptions };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const updateItem = (index: number, field: keyof WorkItem, value: string | string[]) => {
    const items = [...data];
    items[index] = { ...items[index], [field]: value };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const updateDescription = (itemIndex: number, descIndex: number, value: string) => {
    const items = [...data];
    const descriptions = [...items[itemIndex].descriptions];
    descriptions[descIndex] = value;
    items[itemIndex] = { ...items[itemIndex], descriptions };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const addDescription = (itemIndex: number) => {
    const items = [...data];
    items[itemIndex] = { ...items[itemIndex], descriptions: [...items[itemIndex].descriptions, ''] };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const removeDescription = (itemIndex: number, descIndex: number) => {
    const items = [...data];
    const descriptions = items[itemIndex].descriptions.filter((_, i) => i !== descIndex);
    items[itemIndex] = { ...items[itemIndex], descriptions };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const addItem = () => {
    updateSection(sectionId, { data: [...data, { ...EMPTY_WORK }] } as Partial<SectionData>);
  };

  const removeItem = (index: number) => {
    const items = data.filter((_, i) => i !== index);
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  return (
    <div>
      {data.map((item, index) => (
        <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-gray-500">工作经历 #{index + 1}</span>
            <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
          </div>
          <FormField label="公司" value={item.company} onChange={(v) => updateItem(index, 'company', v)} />
          <FormField label="职位" value={item.position} onChange={(v) => updateItem(index, 'position', v)} />
          <div className="grid grid-cols-2 gap-2">
            <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} placeholder="2022-07" />
            <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} placeholder="至今" />
          </div>
          <div className="mb-3">
            <label className="block text-sm font-medium text-gray-700 mb-1">工作描述</label>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDescriptionDragEnd(index)}>
              <SortableContext
                items={data[index].descriptions.map((_, di) => `desc-${sectionId}-${index}-${di}`)}
                strategy={verticalListSortingStrategy}
              >
                {item.descriptions.map((desc, descIndex) => {
                  const descId = `desc-${sectionId}-${index}-${descIndex}`;
                  return (
                    <SortableItem key={descId} id={descId}>
                      {({ dragHandleProps }) => (
                        <div className="flex gap-1 mb-1 items-center">
                          <span
                            className="cursor-grab text-gray-400 hover:text-gray-600 active:cursor-grabbing text-xs"
                            {...dragHandleProps}
                          >
                            ⠿
                          </span>
                          <DescInput value={desc} onBlur={(v) => updateDescription(index, descIndex, v)} />
                          <button
                            className="text-xs text-red-400 hover:text-red-600 px-1"
                            onClick={() => removeDescription(index, descIndex)}
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </SortableItem>
                  );
                })}
              </SortableContext>
            </DndContext>
            <button
              className="text-xs text-blue-600 hover:text-blue-800"
              onClick={() => addDescription(index)}
            >
              + 添加描述
            </button>
          </div>
        </div>
      ))}
      <button
        className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
        onClick={addItem}
      >
        + 添加工作经历
      </button>
    </div>
  );
}
