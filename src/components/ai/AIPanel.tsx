'use client';

import { useResumeStore } from '@/store/resume-store';
import { OptimizeTab } from './OptimizeTab';
import { JDMatchTab } from './JDMatchTab';
import { SuggestTab } from './SuggestTab';
import { CoverLetterTab } from './CoverLetterTab';

type AITab = 'optimize' | 'jd-match' | 'suggest' | 'cover-letter';

const TABS: { key: AITab; label: string }[] = [
  { key: 'optimize', label: '描述优化' },
  { key: 'jd-match', label: 'JD 匹配' },
  { key: 'suggest', label: '措辞建议' },
  { key: 'cover-letter', label: '求职信' },
];

export function AIPanel() {
  const aiPanelOpen = useResumeStore((s) => s.aiPanelOpen);
  const aiActiveTab = useResumeStore((s) => s.aiActiveTab);
  const setAIActiveTab = useResumeStore((s) => s.setAIActiveTab);
  const toggleAIPanel = useResumeStore((s) => s.toggleAIPanel);

  if (!aiPanelOpen) return null;

  return (
    <div className="w-80 border-l border-gray-200 bg-white flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h2 className="text-sm font-medium text-gray-800">AI 助手</h2>
        <button
          className="text-gray-400 hover:text-gray-600"
          onClick={toggleAIPanel}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="flex border-b border-gray-200">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`flex-1 px-2 py-2 text-xs transition-colors ${
              aiActiveTab === tab.key
                ? 'text-purple-700 border-b-2 border-purple-600 font-medium'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setAIActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {aiActiveTab === 'optimize' && <OptimizeTab />}
        {aiActiveTab === 'jd-match' && <JDMatchTab />}
        {aiActiveTab === 'suggest' && <SuggestTab />}
        {aiActiveTab === 'cover-letter' && <CoverLetterTab />}
      </div>
    </div>
  );
}
