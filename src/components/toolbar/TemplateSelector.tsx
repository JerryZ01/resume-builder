'use client';

import { useState, useRef, useEffect } from 'react';
import { useResumeStore } from '@/store/resume-store';

const TEMPLATE_OPTIONS = [
  { value: 'modern-simple',    label: '现代简约' },
  { value: 'classic-business', label: '商务经典' },
  { value: 'creative-accent',  label: '创意强调' },
] as const;

export function TemplateSelector() {
  const templateId = useResumeStore((s) => s.currentResume?.templateId);
  const updateTemplateId = useResumeStore((s) => s.updateTemplateId);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const current = TEMPLATE_OPTIONS.find((t) => t.value === templateId);

  return (
    <div className="relative" ref={ref}>
      <button
        className="flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-200 rounded hover:bg-gray-50"
        onClick={() => setOpen(!open)}
      >
        {current?.label ?? '选择模板'}
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-36 bg-white border border-gray-200 rounded shadow-lg z-50">
          {TEMPLATE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={`w-full text-left px-3 py-2 text-sm ${
                templateId === opt.value
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
              onClick={() => {
                updateTemplateId(opt.value);
                setOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
