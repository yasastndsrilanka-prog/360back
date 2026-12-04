import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, Trash2, Upload } from 'lucide-react';
import { MediaPickerModal } from './MediaPickerModal';
import { uploadAdminMediaFile } from '../../services/cmsAdminApi';
import { useAdminAuth } from '../../context/AdminAuthContext';

interface ImageFieldControlProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder?: string;
  acceptTypes?: 'image' | 'video' | 'all';
  placeholder?: string;
  helperText?: string;
}

export const ImageFieldControl: React.FC<ImageFieldControlProps> = ({
  label,
  value,
  onChange,
  folder = 'uploads',
  acceptTypes = 'image',
  placeholder = '/assets/images/...',
  helperText,
}) => {
  const { refreshBootstrap } = useAdminAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setImgError(false);
  }, [value]);

  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(value || '');

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadAdminMediaFile(file, folder);
      await refreshBootstrap(false);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-[12px] font-semibold text-neutral-700">{label}</label>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3">
        <div className="w-24 h-16 shrink-0 rounded-lg border border-neutral-200 bg-white overflow-hidden flex items-center justify-center">
          {value && !imgError ? (
            isVideo ? (
              <video
                src={value}
                muted
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={value}
                alt={label}
                onError={() => setImgError(true)}
                className="w-full h-full object-contain p-1"
              />
            )
          ) : (
            <span className="text-[10px] font-medium text-neutral-400 text-center px-1">
              {imgError ? 'Preview Unavailable' : 'No Media'}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-[12.5px] text-neutral-800 focus:outline-none focus:border-[#E51B2A]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={
                acceptTypes === 'video'
                  ? 'video/mp4,video/webm,video/quicktime'
                  : acceptTypes === 'image'
                    ? 'image/*'
                    : 'image/*,video/mp4,video/webm,video/quicktime'
              }
              onChange={handleDirectUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-[11.5px] font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading
                ? 'Uploading...'
                : acceptTypes === 'video'
                  ? 'Upload Video'
                  : acceptTypes === 'all'
                    ? 'Upload Media'
                    : 'Upload Image'}
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:border-neutral-400 text-neutral-700 text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Media Library
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-[#E51B2A] text-[11.5px] font-semibold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
          {error && <p className="text-[11px] text-red-600">{error}</p>}
          {helperText && <p className="text-[11px] text-neutral-500">{helperText}</p>}
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        title={label}
        acceptTypes={acceptTypes}
        folder={folder}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => onChange(url)}
      />
    </div>
  );
};
