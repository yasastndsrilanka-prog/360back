import React, { useMemo, useRef, useState } from 'react';
import { Check, Film, Image as ImageIcon, Search, Upload, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { uploadAdminMediaFile } from '../../services/cmsAdminApi';
import type { MediaLibraryItem } from '../../types/cms';

interface MediaPickerModalProps {
  open: boolean;
  title?: string;
  acceptTypes?: 'image' | 'video' | 'all';
  folder?: string;
  onClose: () => void;
  onSelect: (url: string, item?: MediaLibraryItem) => void;
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  open,
  title = 'Select or Upload Media',
  acceptTypes = 'image',
  folder = 'cms-uploads',
  onClose,
  onSelect,
}) => {
  const { bootstrap, refreshBootstrap } = useAdminAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const items = bootstrap?.media ?? [];

  const folders = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const item of items) {
      if (item.folder) set.add(item.folder);
    }
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (acceptTypes === 'image' && item.mediaType !== 'image') return false;
      if (acceptTypes === 'video' && item.mediaType !== 'video') return false;
      if (folderFilter !== 'All' && item.folder !== folderFilter) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.url.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, acceptTypes, folderFilter, search]);

  if (!open) return null;

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setIsUploading(true);
    try {
      const uploaded = await uploadAdminMediaFile(file, folder);
      await refreshBootstrap(false);
      onSelect(uploaded.url, uploaded);
      onClose();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4 bg-neutral-50">
          <div>
            <h3 className="text-[16px] font-bold text-neutral-900">{title}</h3>
            <p className="text-[12px] text-neutral-500">
              Upload a new file directly or select from the Cloud Media Library.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={
                acceptTypes === 'video'
                  ? 'video/mp4,video/webm,video/quicktime'
                  : acceptTypes === 'image'
                    ? 'image/*'
                    : 'image/*,video/mp4,video/webm,video/quicktime'
              }
              onChange={handleUploadChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {isUploading ? 'Uploading...' : 'Upload New File'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-white cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="px-6 py-3 border-b border-neutral-100 flex flex-wrap items-center gap-3 bg-white">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filename or path..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-neutral-200 text-[13px] focus:outline-none focus:border-[#E51B2A]"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                  folderFilter === f
                    ? 'bg-neutral-900 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {uploadError && (
          <div className="mx-6 mt-3 px-4 py-2 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700">
            {uploadError}
          </div>
        )}

        {/* Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full py-12 text-center text-[13px] text-neutral-500">
              No matching media files found. Click "Upload New File" to add one.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.url, item);
                  onClose();
                }}
                className="group text-left rounded-xl border border-neutral-200 hover:border-[#E51B2A] overflow-hidden bg-neutral-50 transition-all hover:shadow-md cursor-pointer"
              >
                <div className="aspect-video bg-neutral-900/5 relative flex items-center justify-center overflow-hidden">
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.url}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={item.url}
                      alt={item.name}
                      className="w-full h-full object-contain p-1.5 group-hover:scale-105 transition-transform"
                      loading="lazy"
                    />
                  )}
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-medium inline-flex items-center gap-1">
                    {item.mediaType === 'video' ? (
                      <Film className="w-2.5 h-2.5" />
                    ) : (
                      <ImageIcon className="w-2.5 h-2.5" />
                    )}
                    {item.mediaType}
                  </span>
                  <span className="opacity-0 group-hover:opacity-100 absolute inset-0 bg-[#E51B2A]/15 flex items-center justify-center transition-opacity">
                    <span className="px-2.5 py-1 rounded-full bg-[#E51B2A] text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow">
                      <Check className="w-3 h-3" /> Select
                    </span>
                  </span>
                </div>
                <div className="p-2.5 bg-white">
                  <p className="text-[11.5px] font-semibold text-neutral-800 truncate">{item.name}</p>
                  <p className="text-[10px] text-neutral-400 truncate">{item.folder}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
