import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ConfirmModal } from '../../components/admin/ConfirmModal';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  bulkDeleteMediaItems,
  deleteAdminMediaItem,
  refreshAdminMediaList,
  uploadAdminMediaFile,
} from '../../services/cmsAdminApi';
import type { MediaLibraryItem } from '../../types/cms';
import { formatFileSize } from '../../utils/cmsAnalytics';

function isDeletableAsset(item: MediaLibraryItem): boolean {
  return (
    item.url.startsWith('/uploads/') ||
    item.url.startsWith('/api/uploads/') ||
    item.id.startsWith('sb-')
  );
}

export const AdminMediaPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const canEdit = user?.role !== 'viewer';
  const media = bootstrap?.media ?? [];
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [folder, setFolder] = useState('All');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'image' | 'video'>('all');
  const [search, setSearch] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [uploadFolder, setUploadFolder] = useState('cms-uploads');
  const [uploading, setUploading] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lightboxItem, setLightboxItem] = useState<MediaLibraryItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    { mode: 'single'; item: MediaLibraryItem } | { mode: 'bulk'; ids: string[] } | null
  >(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const folders = useMemo(() => {
    const s = new Set<string>(['All']);
    for (const m of media) {
      if (m.folder) s.add(m.folder);
    }
    return Array.from(s);
  }, [media]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (folder !== 'All' && m.folder !== folder) return false;
      if (mediaTypeFilter !== 'all' && m.mediaType !== mediaTypeFilter) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.url.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [media, folder, mediaTypeFilter, search]);

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0 || !canEdit) return;
    setError('');
    setNotice('');
    setUploading(true);
    try {
      for (const file of list) {
        await uploadAdminMediaFile(file, uploadFolder);
      }
      await refreshBootstrap(false);
      setNotice(`Uploaded ${list.length} ${list.length === 1 ? 'file' : 'files'} to "${uploadFolder}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleUploadInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await uploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (!canEdit) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadFiles(e.dataTransfer.files);
    }
  };

  const handleRefreshCloud = async () => {
    setSyncingCloud(true);
    setError('');
    try {
      await refreshAdminMediaList();
      await refreshBootstrap(true);
      setNotice('Media library refreshed from storage.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh media.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || !canEdit) return;
    setDeleting(true);
    setError('');
    setNotice('');
    try {
      if (confirmDelete.mode === 'single') {
        await deleteAdminMediaItem(confirmDelete.item.id);
        setSelectedIds((prev) => prev.filter((id) => id !== confirmDelete.item.id));
        setNotice(`Deleted "${confirmDelete.item.name}".`);
      } else {
        const res = await bulkDeleteMediaItems(confirmDelete.ids);
        setSelectedIds([]);
        setNotice(`Deleted ${res.deletedCount} media assets.`);
      }
      await refreshBootstrap(false);
      setConfirmDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete media.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell
      title="Cloud & Local Media Library"
      subtitle="Drag-and-drop photos & videos (MP4/WEBM), preview full-size assets, and copy URLs for any page."
      headerRight={
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={syncingCloud}
            onClick={() => void handleRefreshCloud()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white hover:border-neutral-300 text-[12.5px] font-semibold text-neutral-700 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
            Sync Storage
          </button>
          {canEdit && (
            <>
              <input
                type="text"
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                placeholder="Folder name..."
                aria-label="Target upload folder"
                className="hidden sm:block rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[12.5px] w-36"
              />
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/*,video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleUploadInput(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Upload Files'}
              </button>
            </>
          )}
        </div>
      }
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px]">
          {error}
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      {canEdit && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`mb-5 rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
            dragActive
              ? 'border-[#E51B2A] bg-red-50/40'
              : 'border-neutral-300 bg-white hover:border-neutral-400'
          }`}
        >
          <p className="text-[13.5px] font-semibold text-neutral-800">
            Drag &amp; drop images or MP4/WEBM videos here to upload into{' '}
            <span className="font-mono text-[#E51B2A]">/{uploadFolder || 'cms-uploads'}</span>
          </p>
          <p className="text-[11.5px] text-neutral-500 mt-1">
            PNG, JPG, WEBP, SVG, GIF, MP4, WEBM, MOV up to 25MB per file.
          </p>
        </div>
      )}

      {/* Filter & Bulk Controls */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 mb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search uploaded photos & videos..."
              aria-label="Search media assets"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-200 text-[13px]"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(['all', 'image', 'video'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMediaTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold capitalize cursor-pointer ${
                  mediaTypeFilter === t
                    ? 'bg-[#E51B2A] text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {t === 'all' ? 'All Types' : `${t}s`}
              </button>
            ))}
          </div>
          {canEdit && selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDelete({ mode: 'bulk', ids: selectedIds })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[#E51B2A] text-[12px] font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Selected ({selectedIds.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolder(f)}
              className={`px-3 py-1 rounded-lg text-[12px] font-semibold cursor-pointer ${
                folder === f
                  ? 'bg-neutral-900 text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Media Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((item) => {
          const deletable = canEdit && isDeletableAsset(item);
          const isSelected = selectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${
                isSelected ? 'border-[#E51B2A]' : 'border-neutral-200'
              }`}
            >
              <div className="aspect-video bg-neutral-100 relative flex items-center justify-center overflow-hidden group">
                {item.mediaType === 'video' ? (
                  <video src={item.url} controls muted className="w-full h-full object-cover" />
                ) : (
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-full h-full object-contain p-2"
                    loading="lazy"
                  />
                )}
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                  {item.mediaType === 'video' ? (
                    <Film className="w-3 h-3" />
                  ) : (
                    <ImageIcon className="w-3 h-3" />
                  )}
                  {item.folder}
                </span>
                <div className="absolute top-2 right-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    aria-label={`Preview ${item.name}`}
                    className="w-7 h-7 rounded-lg bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {deletable && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(item.id)}
                      aria-label={`Select ${item.name}`}
                      className="w-4 h-4 accent-[#E51B2A] cursor-pointer"
                    />
                  )}
                </div>
              </div>

              <div className="p-3 space-y-2 border-t border-neutral-100">
                <div>
                  <p className="text-[12.5px] font-bold text-neutral-900 truncate">{item.name}</p>
                  <p className="text-[11px] text-neutral-400 tabular-nums mt-0.5">
                    {formatFileSize(item.sizeBytes)} ·{' '}
                    {new Date(item.uploadedAtIso).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(item.url);
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(''), 1800);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-[11.5px] font-semibold hover:border-neutral-400 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy URL
                      </>
                    )}
                  </button>
                  {deletable && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ mode: 'single', item })}
                      className="p-1.5 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 cursor-pointer"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${lightboxItem.name}`}
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-neutral-900 truncate">
                  {lightboxItem.name}
                </p>
                <p className="text-[11.5px] text-neutral-500 font-mono truncate">
                  {lightboxItem.url}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 text-[12px] font-semibold text-neutral-700 hover:border-neutral-400"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="Close media preview"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-neutral-950 flex items-center justify-center max-h-[72vh] p-4">
              {lightboxItem.mediaType === 'video' ? (
                <video
                  src={lightboxItem.url}
                  controls
                  className="max-h-[66vh] max-w-full rounded-lg"
                />
              ) : (
                <img
                  src={lightboxItem.url}
                  alt={lightboxItem.name}
                  className="max-h-[66vh] max-w-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title={
          confirmDelete?.mode === 'bulk'
            ? `Delete ${confirmDelete.ids.length} media files?`
            : `Delete "${confirmDelete?.item.name || ''}"?`
        }
        description="Make sure this file is not actively referenced by a brand, page hero, or news article before deleting."
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </AdminShell>
  );
};
export default AdminMediaPage;
