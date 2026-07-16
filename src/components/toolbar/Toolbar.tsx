'use client';

import { useState } from 'react';
import { TemplateSelector } from './TemplateSelector';
import { ThemePanel } from './ThemePanel';
import { AIButton } from './AIButton';
import { ExportPDFButton } from './ExportPDFButton';

export function Toolbar() {
  const [themePanelOpen, setThemePanelOpen] = useState(false);

  return (
    <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white">
      <div className="flex items-center gap-4">
        <span className="text-lg font-bold text-gray-800">简历构建器</span>
        <TemplateSelector />
      </div>

      <div className="flex items-center gap-3">
        <div className="relative">
          <button
            className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded ${
              themePanelOpen
                ? 'bg-blue-50 text-blue-700 border border-blue-300'
                : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
            onClick={() => setThemePanelOpen(!themePanelOpen)}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            排版调整
          </button>
          <ThemePanel open={themePanelOpen} onClose={() => setThemePanelOpen(false)} />
        </div>
        <AIButton />
        <ExportPDFButton />
      </div>
    </div>
  );
}
