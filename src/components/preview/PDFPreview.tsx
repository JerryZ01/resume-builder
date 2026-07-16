'use client';

import { useResumeStore } from '@/store/resume-store';
import { TemplateRenderer } from './TemplateRenderer';
import { pdf } from '@react-pdf/renderer';
import { useState, useCallback } from 'react';

export function PDFPreview() {
  const currentResume = useResumeStore((s) => s.currentResume);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePreview = useCallback(async () => {
    if (!currentResume) return;
    setLoading(true);
    try {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      const blob = await pdf(<TemplateRenderer resume={currentResume} />).toBlob();
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
    } finally {
      setLoading(false);
    }
  }, [currentResume, pdfUrl]);

  if (!currentResume) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        请选择或创建一份简历
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col">
      <div className="flex items-center justify-center py-3">
        <button
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          onClick={handlePreview}
          disabled={loading}
        >
          {loading ? '生成中...' : '预览 PDF'}
        </button>
        {pdfUrl && (
          <button
            className="ml-2 px-4 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50"
            onClick={() => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }}
          >
            关闭预览
          </button>
        )}
      </div>
      {pdfUrl ? (
        <iframe src={pdfUrl} className="flex-1 w-full border-0" />
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
          点击"预览 PDF"按钮查看简历效果
        </div>
      )}
    </div>
  );
}
