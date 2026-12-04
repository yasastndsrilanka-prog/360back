import React, { useRef, useState } from 'react';
import { Bold, Eye, Italic, Pencil } from 'lucide-react';
import { RichTextContent } from '../../utils/richText';

interface RichTextInputProps {
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  rows?: number;
  placeholder?: string;
  hint?: string;
  singleLine?: boolean;
}

export const RichTextInput: React.FC<RichTextInputProps> = ({
  label,
  value,
  onChange,
  rows = 3,
  placeholder,
  hint,
  singleLine = false,
}) => {
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const applyWrap = (marker: '**' | '*') => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || (marker === '**' ? 'bold text' : 'italic text');
    const next = `${value.slice(0, start)}${marker}${selected}${marker}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + marker.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyWrap('**');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyWrap('*');
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label && (
          <label className="text-[12px] font-semibold text-neutral-700">{label}</label>
        )}
        <div className="flex items-center gap-1 ml-auto">
          <button
            type="button"
            onClick={() => applyWrap('**')}
            title="Bold (**text** or Ctrl/Cmd+B)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 bg-white text-[11px] font-bold text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A] transition-colors cursor-pointer"
          >
            <Bold className="w-3 h-3" />
            Bold
          </button>
          <button
            type="button"
            onClick={() => applyWrap('*')}
            title="Italic (*text* or Ctrl/Cmd+I)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 bg-white text-[11px] italic font-semibold text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A] transition-colors cursor-pointer"
          >
            <Italic className="w-3 h-3" />
            Italic
          </button>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
              showPreview
                ? 'border-[#E51B2A] bg-red-50 text-[#E51B2A]'
                : 'border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {showPreview ? <Pencil className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            {showPreview ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>

      {showPreview ? (
        <div className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-neutral-800 min-h-[44px]">
          {value.trim() ? (
            <RichTextContent text={value} />
          ) : (
            <span className="text-neutral-400 italic">Nothing entered yet...</span>
          )}
        </div>
      ) : singleLine ? (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-[13.5px] text-neutral-900 focus:outline-none focus:border-[#E51B2A] focus:ring-2 focus:ring-[#E51B2A]/15"
        />
      ) : (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-900 focus:outline-none focus:border-[#E51B2A] focus:ring-2 focus:ring-[#E51B2A]/15 leading-relaxed"
        />
      )}

      {hint && <p className="text-[11px] text-neutral-500">{hint}</p>}
    </div>
  );
};
