'use client';

import { useResumeStore } from '@/store/resume-store';

export function AIButton() {
  const aiPanelOpen = useResumeStore((s) => s.aiPanelOpen);
  const toggleAIPanel = useResumeStore((s) => s.toggleAIPanel);

  return (
    <button
      className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded ${
        aiPanelOpen
          ? 'bg-purple-100 text-purple-700 border border-purple-300'
          : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
      }`}
      onClick={toggleAIPanel}
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
      AI 助手
    </button>
  );
}
