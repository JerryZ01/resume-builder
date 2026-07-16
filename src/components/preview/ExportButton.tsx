'use client';

import { useResumeStore } from '@/store/resume-store';
import { pdf } from '@react-pdf/renderer';
import { TemplateRenderer } from './TemplateRenderer';

export function ExportButton() {
  const currentResume = useResumeStore((s) => s.currentResume);

  const handleExport = async () => {
    if (!currentResume) return;
    const blob = await pdf(<TemplateRenderer resume={currentResume} />).toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentResume.name}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
      onClick={handleExport}
      disabled={!currentResume}
    >
      导出 PDF
    </button>
  );
}
