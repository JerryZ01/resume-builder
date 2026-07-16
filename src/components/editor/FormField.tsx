'use client';

import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';

interface FormFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'textarea';
  placeholder?: string;
  debounceMs?: number;
}

export function FormField({
  label, value, onChange, type = 'text', placeholder, debounceMs = 300,
}: FormFieldProps) {
  const debouncedOnChange = useDebouncedCallback(onChange, debounceMs);

  return (
    <div className="mb-3">
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {type === 'textarea' ? (
        <textarea
          className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
          value={value}
          onChange={(e) => debouncedOnChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
        />
      ) : (
        <input
          className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
          type="text"
          value={value}
          onChange={(e) => debouncedOnChange(e.target.value)}
          placeholder={placeholder}
        />
      )}
    </div>
  );
}
