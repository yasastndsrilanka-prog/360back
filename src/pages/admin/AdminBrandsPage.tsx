import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Film,
  Image as ImageIcon,
  MonitorPlay,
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
  deleteBrand,
  deleteBrandCategory,
  saveAdminSettings,
  upsertBrand,
  upsertBrandCategory,
} from '../../services/cmsAdminApi';
import type {
  BrandTabletAdItem,
  BrandTabletShowcaseConfig,
  CmsBrandEntity,
} from '../../types/cms';
import { sanitizeSlug } from '../../utils/cmsHelpers';

function makeEmptyBrand(nextOrder: number): CmsBrandEntity {
  return {
    id: `brand-${Date.now()}`,
    slug: `new-brand-${nextOrder}`,
    name: 'New Brand',
    cardTitle: 'NEW BRAND',
    cardSubtitle: 'SPECIALIZED SOLUTIONS',
    shortCategory: 'Specialized Solutions',
    brandGroup: 'corporate',
    categoryId: 'corporate',
    tagline: 'Integrated solutions tailored for modern enterprises.',
    summary: 'Provide an executive overview of this brand division.',
    overview: 'Detailed division overview.',
    portfolioBullets: ['Strategic Advisory & Execution', 'Operational Excellence'],
    exploreLabel: 'Explore Brand',
    externalUrl: 'https://360management.lk',
    capabilities: [],
    keyOutcomes: [],
    idealFor: [],
    accentTint: '#E51B2A',
    logoLightUrl: '',
    logoDarkUrl: '',
    bannerImage: {
      src: '/assets/images/journal-corporate-overview.jpg',
      alt: 'Brand banner',
      focalPointClass: 'object-center',
    },
    gallery: [],
    seo: {
      metaTitle: '',
      metaDescription: '',
      keywords: '',
      ogImageUrl: '',
    },
    displayOrder: nextOrder,
    isActive: true,
  };
}

export const AdminBrandsPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const canEdit = user?.role !== 'viewer';
  const brands = bootstrap?.cms.brands ?? [];
  const categories = bootstrap?.cms.brandCategories ?? [];

  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<CmsBrandEntity | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [tabletConfig, setTabletConfig] = useState<BrandTabletShowcaseConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingTablet, setSavingTablet] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (brands.length > 0 && !selectedId) {
      const paramId =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('select')
          : null;
      const target = (paramId && brands.find((b) => b.id === paramId)) || brands[0];
      setSelectedId(target.id);
      setDraft(structuredClone(target));
    }
  }, [brands, selectedId]);

  useEffect(() => {
    if (bootstrap?.cms.settings.brandTabletShowcase && !tabletConfig) {
      setTabletConfig(structuredClone(bootstrap.cms.settings.brandTabletShowcase));
    }
  }, [bootstrap, tabletConfig]);

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return brands.filter((b) => {
      const catMatch = categoryFilter === 'all' || b.categoryId === categoryFilter;
      const qMatch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        b.shortCategory.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [brands, searchQuery, categoryFilter]);

  const handleSelectBrand = (brand: CmsBrandEntity) => {
    setSelectedId(brand.id);
    setDraft(structuredClone(brand));
    setNotice('');
    setError('');
  };

  const handleDuplicateBrand = () => {
    if (!draft || !canEdit) return;
    const copy: CmsBrandEntity = {
      ...structuredClone(draft),
      id: `brand-${Date.now()}`,
      slug: sanitizeSlug(`${draft.slug}-copy-${Date.now().toString().slice(-3)}`),
      name: `${draft.name} (Copy)`,
      cardTitle: `${draft.cardTitle} COPY`,
      displayOrder: brands.length + 1,
      isActive: false,
    };
    setSelectedId(copy.id);
    setDraft(copy);
    setNotice('Created a hidden duplicate draft. Review and click Save Brand to publish.');
  };

  const handleSaveBrand = async () => {
    if (!draft || !canEdit) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const saved = await upsertBrand(draft);
      await refreshBootstrap(true);
      setSelectedId(saved.id);
      setDraft(structuredClone(saved));
      setNotice(`Saved brand "${saved.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save brand.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteBrand = async () => {
    if (!draft || !canEdit) return;
    setSaving(true);
    setError('');
    try {
      await deleteBrand(draft.id);
      await refreshBootstrap(true);
      setConfirmDeleteOpen(false);
      setSelectedId('');
      setDraft(null);
      setNotice('Brand deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete brand.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryLabel.trim() || !canEdit) return;
    setError('');
    try {
      await upsertBrandCategory({ label: newCategoryLabel.trim() });
      setNewCategoryLabel('');
      await refreshBootstrap(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add category.');
    }
  };

  const handleSaveTabletConfig = async () => {
    if (!tabletConfig || !bootstrap?.cms.settings || !canEdit) return;
    setSavingTablet(true);
    setNotice('');
    setError('');
    try {
      const updated = await saveAdminSettings({
        ...bootstrap.cms.settings,
        brandTabletShowcase: tabletConfig,
      });
      setTabletConfig(structuredClone(updated.brandTabletShowcase));
      await refreshBootstrap(true);
      setNotice('Brands Tablet Showcase & Advertisements updated live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Tablet Showcase settings.');
    } finally {
      setSavingTablet(false);
    }
  };

  const addTabletAdSlide = (mediaType: 'image' | 'video') => {
    if (!tabletConfig || !canEdit) return;
    const nextAd: BrandTabletAdItem = {
      id: `tab-ad-${Date.now()}`,
      title: mediaType === 'video' ? 'Featured Video Showcase' : 'Featured Brand Visual',
      subtitle: '360 Management Ecosystem',
      mediaType,
      mediaUrl:
        mediaType === 'image' ? '/assets/images/banner-services-consulting.jpg' : '',
      linkUrl: '/contact',
      displayOrder: tabletConfig.ads.length + 1,
      isActive: true,
    };
    setTabletConfig({
      ...tabletConfig,
      mode: tabletConfig.mode === 'interactive' ? 'hybrid' : tabletConfig.mode,
      ads: [...tabletConfig.ads, nextAd],
    });
  };

  return (
    <AdminShell
      title="Brand Portfolio & Ecosystem"
      subtitle="Manage divisions, capabilities, outcomes, galleries, logos, SEO, and Tablet Advertisements."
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

      {/* Brand Categories */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-[14px] font-bold text-neutral-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#E51B2A]" />
            Brand Categories
          </h2>
          {canEdit && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCategoryLabel}
                onChange={(e) => setNewCategoryLabel(e.target.value)}
                placeholder="New category label..."
                aria-label="New brand category label"
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[12.5px]"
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
                      await deleteBrandCategory(c.id);
                      await refreshBootstrap(true);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Failed to delete category.');
                    }
                  }}
                  className="text-neutral-400 hover:text-red-600 cursor-pointer"
                  aria-label={`Remove category ${c.label}`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Tablet Showcase & Video/Photo Advertisements Manager */}
      {tabletConfig && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 mb-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
            <div>
              <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
                <MonitorPlay className="w-4 h-4 text-[#E51B2A]" />
                Brands Page Tablet Showcase & Advertisements
              </h2>
              <p className="text-[12px] text-neutral-500 mt-0.5">
                Choose Interactive 360 Mode, Auto-Scrolling Video/Photo Ads, or Hybrid mode.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => void handleSaveTabletConfig()}
                disabled={savingTablet}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {savingTablet ? 'Saving...' : 'Save Tablet Showcase'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Tablet Display Mode
              </label>
              <select
                value={tabletConfig.mode}
                disabled={!canEdit}
                onChange={(e) =>
                  setTabletConfig({
                    ...tabletConfig,
                    mode: e.target.value as BrandTabletShowcaseConfig['mode'],
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px] disabled:bg-neutral-50"
              >
                <option value="interactive">Interactive 360 Cursor Mode Only</option>
                <option value="ads">Auto-Scroll Ads Slider Only (Videos & Photos)</option>
                <option value="hybrid">Hybrid (Interactive Screen + Auto-Scroll Ads)</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Auto-Scroll Interval (ms)
              </label>
              <input
                type="number"
                min={2000}
                max={20000}
                step={500}
                disabled={!canEdit}
                value={tabletConfig.autoScrollIntervalMs}
                onChange={(e) =>
                  setTabletConfig({
                    ...tabletConfig,
                    autoScrollIntervalMs: Number(e.target.value) || 4500,
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px] tabular-nums disabled:bg-neutral-50"
              />
            </div>
            {canEdit && (
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => addTabletAdSlide('image')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white hover:border-[#E51B2A] text-[12px] font-semibold cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#E51B2A]" /> + Photo Ad
                </button>
                <button
                  type="button"
                  onClick={() => addTabletAdSlide('video')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white hover:border-[#E51B2A] text-[12px] font-semibold cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 text-[#E51B2A]" /> + Video Ad
                </button>
              </div>
            )}
          </div>

          {tabletConfig.ads.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {tabletConfig.ads.map((ad, idx) => (
                <div
                  key={ad.id}
                  className="rounded-xl border border-neutral-200 p-4 bg-neutral-50/60 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-neutral-700 uppercase">
                      Slide #{idx + 1} · {ad.mediaType}
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="text-[11.5px] flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={ad.isActive}
                          onChange={(e) => {
                            const next = [...tabletConfig.ads];
                            next[idx] = { ...ad, isActive: e.target.checked };
                            setTabletConfig({ ...tabletConfig, ads: next });
                          }}
                        />
                        Active
                      </label>
                      {canEdit && (
                        <button
                          type="button"
                          aria-label={`Remove tablet slide ${ad.title}`}
                          onClick={() =>
                            setTabletConfig({
                              ...tabletConfig,
                              ads: tabletConfig.ads.filter((item) => item.id !== ad.id),
                            })
                          }
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={ad.title}
                      onChange={(e) => {
                        const next = [...tabletConfig.ads];
                        next[idx] = { ...ad, title: e.target.value };
                        setTabletConfig({ ...tabletConfig, ads: next });
                      }}
                      placeholder="Ad Title"
                      className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[12.5px]"
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={ad.linkUrl || ''}
                      onChange={(e) => {
                        const next = [...tabletConfig.ads];
                        next[idx] = { ...ad, linkUrl: e.target.value };
                        setTabletConfig({ ...tabletConfig, ads: next });
                      }}
                      placeholder="Click Link (optional)"
                      className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[12.5px]"
                    />
                  </div>
                  <ImageFieldControl
                    label={ad.mediaType === 'video' ? 'Ad Video (MP4/WEBM)' : 'Ad Photo'}
                    value={ad.mediaUrl}
                    onChange={(url) => {
                      const next = [...tabletConfig.ads];
                      next[idx] = { ...ad, mediaUrl: url };
                      setTabletConfig({ ...tabletConfig, ads: next });
                    }}
                    acceptTypes={ad.mediaType}
                    folder="tablet-ads"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Brand Master-Detail Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-neutral-600 uppercase tracking-wider tabular-nums">
              Brands ({filteredBrands.length}/{brands.length})
            </h3>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const fresh = makeEmptyBrand(brands.length + 1);
                  setSelectedId(fresh.id);
                  setDraft(fresh);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E51B2A] text-white text-[12px] font-semibold hover:bg-[#c81523] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Brand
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
                placeholder="Search brands..."
                aria-label="Search brands"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-[12.5px]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter brands by category"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px]"
            >
              <option value="all">All</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            {filteredBrands.map((b) => {
              const active = b.id === selectedId;
              const thumb = b.logoDarkUrl || b.logoLightUrl;
              const isWhiteAsset =
                Boolean(thumb) && (!b.logoDarkUrl || /white/i.test(thumb || ''));
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelectBrand(b)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#121316] text-white border-[#121316] shadow-md'
                      : 'bg-white text-neutral-900 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden p-1.5 ${
                        isWhiteAsset
                          ? 'bg-neutral-900 border-neutral-700'
                          : active
                            ? 'bg-white border-white/20'
                            : 'bg-neutral-50 border-neutral-200'
                      }`}
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={b.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-neutral-400">
                          {b.name.slice(0, 3).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold truncate">{b.name}</p>
                      <p
                        className={`text-[11.5px] truncate ${
                          active ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        #{b.displayOrder} · {b.shortCategory} · /{b.slug}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[10.5px] font-bold uppercase ${
                      b.isActive !== false ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {b.isActive !== false ? 'Active' : 'Hidden'}
                  </span>
                </button>
              );
            })}
            {filteredBrands.length === 0 && (
              <p className="text-[12.5px] text-neutral-400 text-center py-6 bg-white rounded-xl border border-neutral-200">
                No brands match your filter.
              </p>
            )}
          </div>
        </div>

        {/* Right Detail Editor */}
        {draft && (
          <div className="lg:col-span-8 bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-[17px] font-bold text-neutral-900">Edit Brand: {draft.name}</h2>
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-neutral-700">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={draft.isActive !== false}
                    onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                  />
                  Active on Website
                </label>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDuplicateBrand}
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
                    onClick={() => void handleSaveBrand()}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E51B2A] hover:bg-[#c81523] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Brand'}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Brand Name
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  URL Slug (/brands/...)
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
                  Category
                </label>
                <select
                  disabled={!canEdit}
                  value={draft.categoryId}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      categoryId: e.target.value,
                      brandGroup: e.target.value === 'creative' ? 'creative' : 'corporate',
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                    Card Subtitle
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.cardSubtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        cardSubtitle: e.target.value,
                        shortCategory: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13.5px] disabled:bg-neutral-50"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                    Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={!canEdit}
                    value={draft.displayOrder}
                    onChange={(e) =>
                      setDraft({ ...draft, displayOrder: Number(e.target.value) || 1 })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13.5px] tabular-nums disabled:bg-neutral-50"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Brand Tagline
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.tagline || ''}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  placeholder="Short positioning statement..."
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Explore Button Label
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.exploreLabel || ''}
                  onChange={(e) => setDraft({ ...draft, exploreLabel: e.target.value })}
                  placeholder={`Explore ${draft.name}`}
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  External Subdomain Link
                </label>
                <input
                  type="url"
                  disabled={!canEdit}
                  value={draft.externalUrl || ''}
                  onChange={(e) => setDraft({ ...draft, externalUrl: e.target.value })}
                  placeholder="https://rewave.360management.lk"
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px] disabled:bg-neutral-50"
                />
              </div>
            </div>

            <RichTextInput
              label="Brand Summary Description (Supports Bold & Italic)"
              value={draft.summary}
              onChange={(val) => setDraft({ ...draft, summary: val })}
              rows={3}
            />

            <RichTextInput
              label="Full Brand Overview (Supports Bold & Italic)"
              value={draft.overview}
              onChange={(val) => setDraft({ ...draft, overview: val })}
              rows={3}
            />

            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Brands Card Bullet Services (One per line)
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={(draft.portfolioBullets ?? []).join('\n')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    portfolioBullets: e.target.value
                      .split('\n')
                      .filter((line) => line.trim().length > 0),
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13px] disabled:bg-neutral-50"
              />
            </div>

            {/* Capabilities Editor */}
            <div className="rounded-xl border border-neutral-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-neutral-900">
                  Core Capabilities ({draft.capabilities.length})
                </h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        capabilities: [
                          ...draft.capabilities,
                          { title: 'New Capability', description: '' },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-neutral-300 text-[12px] font-semibold cursor-pointer hover:border-[#E51B2A] hover:text-[#E51B2A]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Capability
                  </button>
                )}
              </div>
              {draft.capabilities.map((cap, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={cap.title}
                      onChange={(e) => {
                        const next = [...draft.capabilities];
                        next[idx] = { ...cap, title: e.target.value };
                        setDraft({ ...draft, capabilities: next });
                      }}
                      placeholder="Capability title"
                      className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-[13px] font-semibold"
                    />
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`Remove capability ${cap.title}`}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            capabilities: draft.capabilities.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-red-500 hover:text-red-700 text-[11.5px] font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={cap.description}
                    onChange={(e) => {
                      const next = [...draft.capabilities];
                      next[idx] = { ...cap, description: e.target.value };
                      setDraft({ ...draft, capabilities: next });
                    }}
                    placeholder="Capability details..."
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-[12.5px]"
                  />
                </div>
              ))}
            </div>

            {/* Key Outcomes & Ideal For */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Key Outcomes (One per line)
                </label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={(draft.keyOutcomes ?? []).join('\n')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      keyOutcomes: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[12.5px] disabled:bg-neutral-50"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Ideal For / Target Audience (One per line)
                </label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={(draft.idealFor ?? []).join('\n')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      idealFor: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[12.5px] disabled:bg-neutral-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ImageFieldControl
                label="Brand Light Logo (For Light Card)"
                value={draft.logoLightUrl || ''}
                onChange={(url) => setDraft({ ...draft, logoLightUrl: url })}
                folder="brand-logos"
              />
              <ImageFieldControl
                label="Brand White/Dark Logo (For Red Card)"
                value={draft.logoDarkUrl || ''}
                onChange={(url) => setDraft({ ...draft, logoDarkUrl: url })}
                folder="brand-logos"
              />
            </div>

            <ImageFieldControl
              label="Brand Hero Banner Photo"
              value={draft.bannerImage.src}
              onChange={(url) =>
                setDraft({ ...draft, bannerImage: { ...draft.bannerImage, src: url } })
              }
              folder="brands"
            />

            {/* Brand Showcase Gallery */}
            <div className="rounded-xl border border-neutral-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-neutral-900">
                  Brand Showcase Gallery ({(draft.gallery ?? []).length})
                </h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        gallery: [
                          ...(draft.gallery ?? []),
                          {
                            src: '/assets/images/journal-brand-production.jpg',
                            alt: `${draft.name} showcase`,
                            caption: '',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-neutral-300 text-[12px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Photo
                  </button>
                )}
              </div>
              {(draft.gallery ?? []).map((g, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-neutral-200 p-3 space-y-2 bg-neutral-50"
                >
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-neutral-500">
                      Gallery Photo #{idx + 1}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            gallery: (draft.gallery ?? []).filter((_, i) => i !== idx),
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
                      const next = [...(draft.gallery ?? [])];
                      next[idx] = { ...g, src: url };
                      setDraft({ ...draft, gallery: next });
                    }}
                    folder="brands"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={g.caption || ''}
                    onChange={(e) => {
                      const next = [...(draft.gallery ?? [])];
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
            <div className="rounded-xl border border-neutral-200 p-4 bg-neutral-50/70 space-y-4">
              <h3 className="text-[14px] font-bold text-neutral-900">
                Brand SEO & Link Share Preview Photo (og:image)
              </h3>
              <ImageFieldControl
                label="Social Share Image (Shown when sharing brand link)"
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
                    setDraft({ ...draft, seo: { ...(draft.seo ?? {}), metaTitle: e.target.value } })
                  }
                  placeholder="Custom SEO Meta Title"
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.seo?.keywords || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, seo: { ...(draft.seo ?? {}), keywords: e.target.value } })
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
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title={`Delete "${draft?.name || 'Brand'}"?`}
        description="This permanently removes the brand from the CMS and public website. You can hide it instead using the Active checkbox."
        confirmLabel="Delete Brand"
        busy={saving}
        onConfirm={handleConfirmDeleteBrand}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </AdminShell>
  );
};
export default AdminBrandsPage;
