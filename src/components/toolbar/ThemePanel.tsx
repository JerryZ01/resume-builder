'use client';

import { useResumeStore } from '@/store/resume-store';
import type { ColorScheme, Spacing, FontFamily } from '@/types/resume';

const COLOR_OPTIONS: { value: ColorScheme; label: string; className: string }[] = [
  { value: 'blue',   label: '蓝色', className: 'bg-blue-600' },
  { value: 'green',  label: '绿色', className: 'bg-green-600' },
  { value: 'gray',   label: '灰色', className: 'bg-gray-600' },
  { value: 'red',    label: '红色', className: 'bg-red-600' },
  { value: 'purple', label: '紫色', className: 'bg-purple-600' },
  { value: 'black',  label: '黑色', className: 'bg-black' },
];

const SPACING_OPTIONS: { value: Spacing; label: string }[] = [
  { value: 'compact',  label: '紧凑' },
  { value: 'standard', label: '标准' },
  { value: 'spacious', label: '宽松' },
];

const FONT_OPTIONS: { value: FontFamily; label: string }[] = [
  { value: 'default', label: '默认' },
  { value: 'serif',   label: '衬线' },
  { value: 'mono',    label: '等宽' },
];

interface ThemePanelProps {
  open: boolean;
  onClose: () => void;
}

export function ThemePanel({ open }: ThemePanelProps) {
  const theme = useResumeStore((s) => s.currentResume?.theme);
  const updateTheme = useResumeStore((s) => s.updateTheme);

  if (!open || !theme) return null;

  return (
    <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg p-4 z-50">
      <div className="mb-4">
        <div className="text-xs text-gray-500 mb-2">配色</div>
        <div className="flex gap-2">
          {COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={`w-8 h-8 rounded-full ${opt.className} ${
                theme.colorScheme === opt.value
                  ? 'ring-2 ring-offset-2 ring-blue-500'
                  : 'hover:ring-2 hover:ring-offset-1 hover:ring-gray-300'
              }`}
              title={opt.label}
              onClick={() => updateTheme({ colorScheme: opt.value })}
            />
          ))}
        </div>
      </div>

      <div className="mb-4">
        <div className="text-xs text-gray-500 mb-2">间距</div>
        <div className="flex gap-2">
          {SPACING_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={`px-3 py-1.5 text-xs rounded border ${
                theme.spacing === opt.value
                  ? 'bg-blue-50 border-blue-300 text-blue-700'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
              onClick={() => updateTheme({ spacing: opt.value })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs text-gray-500 mb-2">字体</div>
        <div className="flex gap-2">
          {FONT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={`px-3 py-1.5 text-xs rounded border ${
                theme.font === opt.value
                  ? 'bg-blue-50 border-blue-300 text-blue-700'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
              onClick={() => updateTheme({ font: opt.value })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
