import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquareQuote,
  Search,
  X,
} from 'lucide-react';
import type { AdminBootstrapPayload } from '../../services/cmsAdminApi';
import {
  buildCommandSearchIndex,
  filterCommandSearch,
  type CommandSearchItem,
} from '../../utils/cmsAnalytics';

interface CommandPaletteModalProps {
  open: boolean;
  bootstrap: AdminBootstrapPayload | null;
  onClose: () => void;
}

function kindIcon(kind: CommandSearchItem['kind']) {
  switch (kind) {
    case 'page':
      return LayoutGrid;
    case 'brand':
      return Layers;
    case 'news':
      return FileText;
    case 'client':
      return Building2;
    case 'feedback':
      return MessageSquareQuote;
    case 'seo':
      return Globe;
    case 'enquiry':
      return Mail;
    case 'media':
      return ImageIcon;
  }
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  bootstrap,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const index = useMemo(() => {
    if (!bootstrap) return [];
    return buildCommandSearchIndex({
      cms: bootstrap.cms,
      enquiries: bootstrap.enquiries,
      media: bootstrap.media,
    });
  }, [bootstrap]);

  const results = useMemo(() => filterCommandSearch(index, query, 16), [index, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (results.length === 0 ? 0 : (idx + 1) % results.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          results.length === 0 ? 0 : (idx - 1 + results.length) % results.length
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        window.location.assign(results[activeIndex].href);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-start justify-center pt-[10vh] px-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick CMS Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-neutral-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-neutral-200 flex items-center gap-3">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to pages, brands, articles, clients, SEO routes, enquiries, media..."
            aria-label="Search CMS records and pages"
            className="flex-1 bg-transparent text-[14px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto py-2">
          {results.length === 0 ? (
            <div className="px-6 py-10 text-center text-[13px] text-neutral-500">
              No matching CMS pages or records for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="px-2 space-y-0.5">
              {results.map((item, idx) => {
                const Icon = kindIcon(item.kind);
                const selected = idx === activeIndex;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={onClose}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                      selected ? 'bg-neutral-900 text-white' : 'text-neutral-800 hover:bg-neutral-100'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-[#ff6b77]' : 'text-neutral-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold truncate">{item.title}</p>
                        <p
                          className={`text-[11.5px] truncate ${
                            selected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className={`w-3.5 h-3.5 shrink-0 ${
                        selected ? 'text-white' : 'text-neutral-300'
                      }`}
                    />
                  </a>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500">
          <span>Use ↑ ↓ arrows and Enter to navigate</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
