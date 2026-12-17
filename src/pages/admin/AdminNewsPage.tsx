import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Eye,
  Pencil,
  Plus,
  Save,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ConfirmModal } from '../../components/admin/ConfirmModal';
import { ImageFieldControl } from '../../components/admin/ImageFieldControl';
import { RichTextInput } from '../../components/admin/RichTextInput';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  deleteNewsArticle,
  deleteNewsCategory,
  upsertNewsArticle,
  upsertNewsCategory,
} from '../../services/cmsAdminApi';
import type { CmsNewsArticle } from '../../types/cms';
import { estimateReadTime } from '../../utils/cmsAnalytics';
import { sanitizeSlug } from '../../utils/cmsHelpers';
import { RichTextContent } from '../../utils/richText';

function makeEmptyNews(): CmsNewsArticle {
  return {
    id: `news-${Date.now()}`,
    slug: `new-announcement-${Date.now().toString().slice(-4)}`,
    title: 'New Corporate Announcement',
    category: 'Company News',
    categories: ['Company News'],
    divisionName: '360 Management',
    brandId: '360',
    brandIds: ['360'],
    logoUrl: '/assets/logo/360_Logo_-_Horizontal_Cropped.png',
    publishedAt: new Date().toISOString().slice(0, 10),
    publishedLabel: new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    readTime: '3 min read',
    isSampleEntry: false,
    isPublished: true,
    coverImage: {
      src: '/assets/images/journal-corporate-overview.jpg',
      alt: 'Corporate briefing cover',
      focalPointClass: 'object-center',
    },
    shortIntro: 'Provide a clear summary introduction for this news update.',
    content: ['Full editorial paragraph goes here. Supports **bold** and *italic* formatting.'],
    keyHighlights: ['Key strategic highlight 1', 'Key strategic highlight 2'],
    closingNote: '',
    gallery: [],
    relatedSlugs: [],
    seo: {
      metaTitle: '',
      metaDescription: '',
      keywords: '',
      ogImageUrl: '',
    },
  };
}

export const AdminNewsPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const canEdit = user?.role !== 'viewer';
  const articles = bootstrap?.cms.news ?? [];
  const categories = bootstrap?.cms.newsCategories ?? [];
  const brands = bootstrap?.cms.brands ?? [];

  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<CmsNewsArticle | null>(null);
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'draft'>('all');
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (articles.length > 0 && !selectedId) {
      const paramId =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('select')
          : null;
      const target = (paramId && articles.find((a) => a.id === paramId)) || articles[0];
      setSelectedId(target.id);
      setDraft(structuredClone(target));
    }
  }, [articles, selectedId]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'live' && art.isPublished !== false) ||
        (statusFilter === 'draft' && art.isPublished === false);
      const qOk =
        !q ||
        art.title.toLowerCase().includes(q) ||
        art.category.toLowerCase().includes(q) ||
        art.slug.toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [articles, searchQuery, statusFilter]);

  const brandOptions = [
    { id: '360', name: '360 Management (Corporate Group)' },
    ...brands.map((b) => ({ id: b.id, name: b.name })),
  ];

  const handleSelectArticle = (article: CmsNewsArticle) => {
    setSelectedId(article.id);
    setDraft(structuredClone(article));
    setEditorMode('edit');
    setNotice('');
    setError('');
  };

  const handleDuplicateArticle = () => {
    if (!draft || !canEdit) return;
    const copy: CmsNewsArticle = {
      ...structuredClone(draft),
      id: `news-${Date.now()}`,
      slug: sanitizeSlug(`${draft.slug}-copy-${Date.now().toString().slice(-3)}`),
      title: `${draft.title} (Copy)`,
      isPublished: false,
    };
    setSelectedId(copy.id);
    setDraft(copy);
    setEditorMode('edit');
    setNotice('Created a Draft copy. Edit and click Save Article to store.');
  };

  const toggleBrandId = (brandId: string) => {
    if (!draft || !canEdit) return;
    const currentIds =
      Array.isArray(draft.brandIds) && draft.brandIds.length > 0
        ? draft.brandIds
        : [draft.brandId];
    const exists = currentIds.includes(brandId);
    const nextIds = exists
      ? currentIds.filter((id) => id !== brandId)
      : [...currentIds, brandId];
    const finalIds = nextIds.length > 0 ? nextIds : ['360'];
    const divisionNames = finalIds
      .map(
        (id) => brandOptions.find((opt) => opt.id === id)?.name.replace(' (Corporate Group)', '') || id
      )
      .join(' · ');

    setDraft({
      ...draft,
      brandIds: finalIds,
      brandId: finalIds[0],
      divisionName: divisionNames,
    });
  };

  const toggleCategoryLabel = (label: string) => {
    if (!draft || !canEdit) return;
    const currentCats =
      Array.isArray(draft.categories) && draft.categories.length > 0
        ? draft.categories
        : [draft.category];
    const exists = currentCats.includes(label);
    const nextCats = exists
      ? currentCats.filter((c) => c !== label)
      : [...currentCats, label];
    const finalCats = nextCats.length > 0 ? nextCats : [label];
    setDraft({
      ...draft,
      categories: finalCats,
      category: finalCats[0],
    });
  };

  const handleSaveArticle = async () => {
    if (!draft || !canEdit) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const saved = await upsertNewsArticle(draft);
      await refreshBootstrap(true);
      setSelectedId(saved.id);
      setDraft(structuredClone(saved));
      setNotice(`Saved & synced news article "${saved.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save news article.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteArticle = async () => {
    if (!draft || !canEdit) return;
    setSaving(true);
    setError('');
    try {
      await deleteNewsArticle(draft.id);
      await refreshBootstrap(true);
      setConfirmDeleteOpen(false);
      setSelectedId('');
      setDraft(null);
      setNotice('Article deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete article.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryLabel.trim() || !canEdit) return;
    setError('');
    try {
      await upsertNewsCategory({ label: newCategoryLabel.trim() });
      setNewCategoryLabel('');
      await refreshBootstrap(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add news category.');
    }
  };

  return (
    <AdminShell
      title="News & Corporate Journal Manager"
      subtitle="Publish announcements, manage categories, auto-calculate read time, preview formatted articles, and configure SEO."
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* News Categories Manager */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-[14px] font-bold text-neutral-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#E51B2A]" />
            News Categories
          </h2>
          {canEdit && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCategoryLabel}
                onChange={(e) => setNewCategoryLabel(e.target.value)}
                placeholder="New category name (e.g., Press Release)..."
                aria-label="New news category label"
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[12.5px] min-w-[220px]"
              />
              <button
                type="button"
                onClick={() => void handleAddCategory()}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-neutral-900 text-white text-[12px] font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Category
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-neutral-200 bg-neutral-50 text-[12px] font-semibold text-neutral-700"
            >
              {c.label}
              {canEdit && categories.length > 1 && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteNewsCategory(c.id);
                      await refreshBootstrap(true);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Failed to delete category.');
                    }
                  }}
                  className="text-neutral-400 hover:text-red-600 cursor-pointer"
                  aria-label={`Delete category ${c.label}`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Articles Split Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-neutral-600 uppercase tracking-wider tabular-nums">
              Articles ({filteredArticles.length}/{articles.length})
            </h3>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const fresh = makeEmptyNews();
                  setSelectedId(fresh.id);
                  setDraft(fresh);
                  setEditorMode('edit');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E51B2A] text-white text-[12px] font-semibold hover:bg-[#c81523] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Article
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles..."
                aria-label="Search news articles"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-[12.5px]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'live' | 'draft')}
              aria-label="Filter articles by status"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px]"
            >
              <option value="all">All</option>
              <option value="live">Live</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {filteredArticles.map((art) => {
              const active = art.id === selectedId;
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => handleSelectArticle(art)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-[#121316] text-white border-[#121316] shadow-md'
                      : 'bg-white text-neutral-900 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold leading-snug line-clamp-2">{art.title}</p>
                    <p
                      className={`text-[11.5px] mt-1 tabular-nums ${
                        active ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {art.category} · {art.publishedAt}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10.5px] font-bold uppercase ${
                      art.isPublished !== false ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {art.isPublished !== false ? 'Live' : 'Draft'}
                  </span>
                </button>
              );
            })}
            {filteredArticles.length === 0 && (
              <p className="text-[12.5px] text-neutral-400 text-center py-6 bg-white rounded-xl border border-neutral-200">
                No articles match your filter.
              </p>
            )}
          </div>
        </div>

        {/* Right Detail Editor / Live Preview */}
        {draft && (
          <div className="lg:col-span-8 bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex rounded-xl border border-neutral-200 p-0.5 bg-neutral-50">
                  <button
                    type="button"
                    onClick={() => setEditorMode('edit')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                      editorMode === 'edit'
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                      editorMode === 'preview'
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> Live Preview
                  </button>
                </div>

                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-neutral-700">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={draft.isPublished !== false}
                    onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
                  />
                  Published Live
                </label>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDuplicateArticle}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-[12.5px] font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 text-[12.5px] font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveArticle()}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E51B2A] hover:bg-[#c81523] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Article'}
                  </button>
                </div>
              )}
            </div>

            {editorMode === 'preview' ? (
              <article className="space-y-5 max-w-2xl">
                <div className="space-y-2">
                  <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#E51B2A]">
                    {draft.category} · {draft.divisionName}
                  </p>
                  <h2 className="text-2xl font-bold text-neutral-900 leading-tight">
                    {draft.title}
                  </h2>
                  <p className="text-[12.5px] text-neutral-500">
                    {draft.publishedLabel || draft.publishedAt} · {draft.readTime || '3 min read'}
                  </p>
                </div>

                {draft.coverImage?.src && (
                  <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100">
                    <img
                      src={draft.coverImage.src}
                      alt={draft.coverImage.alt || draft.title}
                      className="w-full max-h-[340px] object-cover"
                    />
                  </div>
                )}

                {draft.shortIntro && (
                  <p className="text-[15.5px] font-medium text-neutral-800 leading-relaxed border-l-2 border-[#E51B2A] pl-4">
                    <RichTextContent text={draft.shortIntro} />
                  </p>
                )}

                <div className="space-y-4 text-[14.5px] text-neutral-700 leading-relaxed">
                  {draft.content.map((para, idx) => (
                    <p key={idx}>
                      <RichTextContent text={para} />
                    </p>
                  ))}
                </div>

                {draft.keyHighlights && draft.keyHighlights.length > 0 && (
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2">
                    <p className="text-[12px] font-bold uppercase tracking-wider text-neutral-500">
                      Key Highlights
                    </p>
                    <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] text-neutral-800">
                      {draft.keyHighlights.map((item, idx) => (
                        <li key={idx}>
                          <RichTextContent text={item} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {draft.closingNote && (
                  <p className="text-[13.5px] italic text-neutral-600 border-t border-neutral-200 pt-4">
                    <RichTextContent text={draft.closingNote} />
                  </p>
                )}

                {draft.gallery.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {draft.gallery.map((g, idx) => (
                      <figure key={idx} className="rounded-xl overflow-hidden border border-neutral-200">
                        <img
                          src={g.src}
                          alt={g.alt || `Gallery ${idx + 1}`}
                          className="w-full h-36 object-cover"
                        />
                        {g.caption && (
                          <figcaption className="px-3 py-2 text-[11.5px] text-neutral-600 bg-neutral-50">
                            {g.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                )}
              </article>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      Headline / Title
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      URL Slug (/news/...)
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={draft.slug}
                      onChange={(e) => setDraft({ ...draft, slug: sanitizeSlug(e.target.value) })}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      Published Date (YYYY-MM-DD)
                    </label>
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={draft.publishedAt}
                      onChange={(e) => setDraft({ ...draft, publishedAt: e.target.value })}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] tabular-nums disabled:bg-neutral-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      Display Date Label
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={draft.publishedLabel}
                      onChange={(e) => setDraft({ ...draft, publishedLabel: e.target.value })}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      Estimated Read Time
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={draft.readTime}
                        onChange={(e) => setDraft({ ...draft, readTime: e.target.value })}
                        placeholder="e.g., 4 min read"
                        className="flex-1 rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              readTime: estimateReadTime(draft.content, draft.shortIntro),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-[12px] font-semibold text-neutral-700 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" /> Auto-Calculate
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Categories Selection */}
                <div className="rounded-xl border border-neutral-200 p-4 space-y-2">
                  <label className="block text-[12px] font-bold text-neutral-800">
                    News Categories (Select one or multiple)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const selected =
                        draft.category === cat.label ||
                        (Array.isArray(draft.categories) && draft.categories.includes(cat.label));
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => toggleCategoryLabel(cat.label)}
                          className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                            selected
                              ? 'bg-[#E51B2A] border-[#E51B2A] text-white'
                              : 'bg-white border-neutral-300 text-neutral-700 hover:border-neutral-400'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Multi-Brand Assignment */}
                <div className="rounded-xl border border-neutral-200 p-4 space-y-2">
                  <label className="block text-[12px] font-bold text-neutral-800">
                    Associated Brands
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {brandOptions.map((opt) => {
                      const activeIds =
                        Array.isArray(draft.brandIds) && draft.brandIds.length > 0
                          ? draft.brandIds
                          : [draft.brandId];
                      const isChecked = activeIds.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[12.5px] font-medium cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={isChecked}
                            onChange={() => toggleBrandId(opt.id)}
                            className="accent-[#E51B2A]"
                          />
                          {opt.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ImageFieldControl
                    label="News Cover Photo"
                    value={draft.coverImage.src}
                    onChange={(url) =>
                      setDraft({ ...draft, coverImage: { ...draft.coverImage, src: url } })
                    }
                    folder="news"
                  />
                  <ImageFieldControl
                    label="Division / Partner Logo Overlay"
                    value={draft.logoUrl || ''}
                    onChange={(url) => setDraft({ ...draft, logoUrl: url })}
                    folder="brand-logos"
                  />
                </div>

                <RichTextInput
                  label="Short Intro / Excerpt (Supports Bold & Italic)"
                  value={draft.shortIntro}
                  onChange={(val) => setDraft({ ...draft, shortIntro: val })}
                  rows={2}
                />

                {/* Content Paragraphs */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-bold text-neutral-800">
                      Article Body Paragraphs (Bold & Italic Supported)
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, content: [...draft.content, ''] })}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-neutral-300 text-[12px] font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Paragraph
                      </button>
                    )}
                  </div>
                  {draft.content.map((para, idx) => (
                    <div key={idx} className="rounded-xl border border-neutral-200 p-3 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-bold text-neutral-400">
                          Paragraph #{idx + 1}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                content: draft.content.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-red-500 text-[11px] font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <RichTextInput
                        value={para}
                        onChange={(val) => {
                          const next = [...draft.content];
                          next[idx] = val;
                          setDraft({ ...draft, content: next });
                        }}
                        rows={3}
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                    Key Highlights Bullet List (One per line)
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={(draft.keyHighlights ?? []).join('\n')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        keyHighlights: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13px] disabled:bg-neutral-50"
                  />
                </div>

                <RichTextInput
                  label="Optional Closing Note"
                  value={draft.closingNote || ''}
                  onChange={(val) => setDraft({ ...draft, closingNote: val })}
                  rows={2}
                />

                {/* Event & Project Gallery */}
                <div className="rounded-xl border border-neutral-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13.5px] font-bold text-neutral-900">
                      Event & Project Gallery Photos ({draft.gallery.length})
                    </h3>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            gallery: [
                              ...draft.gallery,
                              {
                                src: '/assets/images/journal-brand-production.jpg',
                                alt: `${draft.title} gallery photo`,
                                caption: '',
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-neutral-300 text-[12px] font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Gallery Photo
                      </button>
                    )}
                  </div>
                  {draft.gallery.map((g, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-neutral-200 p-3 space-y-2 bg-neutral-50"
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-bold text-neutral-500">
                          Gallery Item #{idx + 1}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                gallery: draft.gallery.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-red-500 text-[11px] font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <ImageFieldControl
                        label="Gallery Image"
                        value={g.src}
                        onChange={(url) => {
                          const next = [...draft.gallery];
                          next[idx] = { ...g, src: url };
                          setDraft({ ...draft, gallery: next });
                        }}
                        folder="news-gallery"
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={g.caption || ''}
                        onChange={(e) => {
                          const next = [...draft.gallery];
                          next[idx] = { ...g, caption: e.target.value, alt: e.target.value || g.alt };
                          setDraft({ ...draft, gallery: next });
                        }}
                        placeholder="Photo caption..."
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-[12.5px]"
                      />
                    </div>
                  ))}
                </div>

                {/* Social Share & SEO Section */}
                <div className="rounded-xl border border-neutral-200 p-4 bg-neutral-50/70 space-y-3">
                  <h3 className="text-[14px] font-bold text-neutral-900">
                    News Social Share Photo (og:image) & Google SEO
                  </h3>
                  <ImageFieldControl
                    label="Link Share Preview Photo (WhatsApp / LinkedIn / Facebook)"
                    value={draft.seo?.ogImageUrl || ''}
                    onChange={(url) =>
                      setDraft({ ...draft, seo: { ...(draft.seo ?? {}), ogImageUrl: url } })
                    }
                    folder="social-share"
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={draft.seo?.metaTitle || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          seo: { ...(draft.seo ?? {}), metaTitle: e.target.value },
                        })
                      }
                      placeholder="Custom SEO Meta Title"
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={draft.seo?.keywords || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          seo: { ...(draft.seo ?? {}), keywords: e.target.value },
                        })
                      }
                      placeholder="SEO Keywords (comma separated)"
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={draft.seo?.metaDescription || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        seo: { ...(draft.seo ?? {}), metaDescription: e.target.value },
                      })
                    }
                    placeholder="Custom SEO Meta Description..."
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title={`Delete "${draft?.title || 'Article'}"?`}
        description="This permanently deletes this journal article. You can uncheck Published Live instead to keep it as a Draft."
        confirmLabel="Delete Article"
        busy={saving}
        onConfirm={handleConfirmDeleteArticle}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </AdminShell>
  );
};
export default AdminNewsPage;
