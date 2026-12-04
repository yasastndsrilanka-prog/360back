import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Film, Image as ImageIcon, Search, Trash2, Upload } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { deleteAdminMediaItem, uploadAdminMediaFile } from '../../services/cmsAdminApi';

export const AdminMediaPage: React.FC = () => {
  const { bootstrap, refreshBootstrap } = useAdminAuth();
  const media = bootstrap?.media ?? [];
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [folder, setFolder] = useState('All');
  const [search, setSearch] = useState('');
  const [uploadFolder, setUploadFolder] = useState('cms-uploads');
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState('');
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
      if (q && !m.name.toLowerCase().includes(q) && !m.url.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [media, folder, search]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError('');
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadAdminMediaFile(file, uploadFolder);
      }
      await refreshBootstrap(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <AdminShell
      title="Cloud & Local Media Library"
      subtitle="Upload photos and promotional videos (MP4/WEBM) for News, Brands, Tablet Ads, and Social Share previews."
      headerRight={
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            placeholder="Folder name..."
            className="hidden sm:block rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[12.5px] w-36"
          />
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/webm,video/quicktime"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13px] font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Uploading...' : 'Upload Photos / Videos'}
          </button>
        </div>
      }
    >
      {bootstrap && !bootstrap.supabaseStatus?.writeConfigured && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[12.5px]">
          <strong>Storage Mode:</strong>{' '}
          {bootstrap.storageMode === 'ephemeral-tmp'
            ? 'Temporary serverless directory (/tmp). '
            : 'Local project directory (/public/uploads). '}
          To upload media directly into your Supabase Storage bucket (
          <code>{bootstrap.supabaseStatus?.bucket || '360'}</code>), set{' '}
          <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> in your
          environment variables.
        </div>
      )}

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px]">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-neutral-200 p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search uploaded photos & videos..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-200 text-[13px]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolder(f)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer ${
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

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-neutral-200 overflow-hidden flex flex-col justify-between"
          >
            <div className="aspect-video bg-neutral-100 relative flex items-center justify-center overflow-hidden">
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
            </div>

            <div className="p-3 space-y-2 border-t border-neutral-100">
              <p className="text-[12.5px] font-bold text-neutral-900 truncate">{item.name}</p>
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
                {(item.url.startsWith('/uploads/') ||
                  item.url.startsWith('/api/uploads/') ||
                  item.id.startsWith('sb-')) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminMediaItem(item.id);
                      await refreshBootstrap(false);
                    }}
                    className="p-1.5 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 cursor-pointer"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
};
export default AdminMediaPage;
