'use client';

import { useState } from 'react';
import { useResumeStore } from '@/store/resume-store';
import type { SectionType } from '@/types/resume';

const ADDABLE_SECTIONS: { type: SectionType; label: string }[] = [
  { type: 'project', label: '项目经历' },
  { type: 'award', label: '奖项' },
  { type: 'certificate', label: '证书' },
  { type: 'summary', label: '摘要' },
  { type: 'custom', label: '自定义模块' },
];

export function AddSectionButton() {
  const [isOpen, setIsOpen] = useState(false);
  const addSection = useResumeStore((s) => s.addSection);
  const currentResume = useResumeStore((s) => s.currentResume);

  if (!currentResume) return null;

  const existingTypes = new Set(currentResume.sections.map((s) => s.type));
  const available = ADDABLE_SECTIONS.filter((s) => !existingTypes.has(s.type));

  if (available.length === 0) return null;

  return (
    <div className="mt-4">
      <button
        className="w-full py-2 text-sm text-gray-500 border border-dashed border-gray-300 rounded hover:bg-gray-50"
        onClick={() => setIsOpen(!isOpen)}
      >
        + 添加模块
      </button>
      {isOpen && (
        <div className="mt-2 border border-gray-200 rounded p-2">
          {available.map((s) => (
            <button
              key={s.type}
              className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 rounded"
              onClick={() => {
                addSection(s.type);
                setIsOpen(false);
              }}
            >
              + {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
