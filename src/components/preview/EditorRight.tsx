'use client';

import { PDFPreview } from './PDFPreview';
import { ExportButton } from './ExportButton';

export function EditorRight() {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200">
        <span className="text-sm font-medium text-gray-600">PDF 预览</span>
        <ExportButton />
      </div>
      <div className="flex-1">
        <PDFPreview />
      </div>
    </div>
  );
}
