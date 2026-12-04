import React, { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  FileCode2,
  Globe,
  Plus,
  Save,
  SearchCheck,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ImageFieldControl } from '../../components/admin/ImageFieldControl';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  deletePageSeoRoute,
  saveAdminSettings,
  upsertPageSeoRoute,
} from '../../services/cmsAdminApi';
import type { PageSeoRecord, SeoIntegrationConfig } from '../../types/cms';
import { extractSiteVerificationToken, normalizeRoutePath } from '../../utils/cmsHelpers';

export const AdminSeoPage: React.FC = () => {
  const { bootstrap, refreshBootstrap } = useAdminAuth();
  const routes = bootstrap?.cms.pageSeo ?? [];
  const brands = bootstrap?.cms.brands ?? [];
  const articles = bootstrap?.cms.news ?? [];

  const [seoConfig, setSeoConfig] = useState<SeoIntegrationConfig | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<PageSeoRecord | null>(null);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingRoute, setSavingRoute] = useState(false);
  const [previewKind, setPreviewKind] = useState<'sitemap' | 'robots' | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (bootstrap?.cms.settings.seoIntegration && !seoConfig) {
      setSeoConfig(structuredClone(bootstrap.cms.settings.seoIntegration));
    }
  }, [bootstrap, seoConfig]);

  useEffect(() => {
    if (routes.length > 0 && !selectedId) {
      setSelectedId(routes[0].id);
      setDraft(structuredClone(routes[0]));
    }
  }, [routes, selectedId]);

  const siteOrigin = (bootstrap?.cms.settings.company.siteOrigin || 'https://360management.lk').replace(
    /\/+$/,
    ''
  );

  const loadEndpointPreview = async (kind: 'sitemap' | 'robots') => {
    if (previewKind === kind) {
      setPreviewKind(null);
      return;
    }
    setPreviewKind(kind);
    setLoadingPreview(true);
    setPreviewText('');
    setError('');
    try {
      const endpoint = kind === 'sitemap' ? '/api/sitemap.xml' : '/api/robots.txt';
      const res = await fetch(endpoint, { cache: 'no-store' });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`Failed to fetch ${endpoint} (${res.status})`);
      }
      setPreviewText(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to preview endpoint.');
      setPreviewKind(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSaveGoogleIntegration = async () => {
    if (!seoConfig || !bootstrap?.cms.settings) return;
    setSavingGlobal(true);
    setNotice('');
    setError('');
    try {
      const cleaned: SeoIntegrationConfig = {
        ...seoConfig,
        googleSiteVerification: extractSiteVerificationToken(seoConfig.googleSiteVerification),
        bingSiteVerification: extractSiteVerificationToken(seoConfig.bingSiteVerification),
      };
      await saveAdminSettings({
        ...bootstrap.cms.settings,
        seoIntegration: cleaned,
      });
      setSeoConfig(cleaned);
      await refreshBootstrap(true);
      if (previewKind) {
        const endpoint = previewKind === 'sitemap' ? '/api/sitemap.xml' : '/api/robots.txt';
        const res = await fetch(endpoint, { cache: 'no-store' });
        if (res.ok) setPreviewText(await res.text());
      }
      setNotice('Google SEO Verification, Robots.txt rules & Sitemap configuration saved live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Google SEO configuration.');
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleSaveRoute = async () => {
    if (!draft) return;
    setSavingRoute(true);
    setNotice('');
    setError('');
    try {
      const saved = await upsertPageSeoRoute(draft);
      await refreshBootstrap(true);
      setSelectedId(saved.id);
      setDraft(structuredClone(saved));
      setNotice(`Saved SEO & Social Share metadata for route "${saved.routePath}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save SEO route.');
    } finally {
      setSavingRoute(false);
    }
  };

  return (
    <AdminShell
      title="SEO, Google Verification & Sitemap Routes"
      subtitle="Configure Google Search Console verification, Bing verification, GA4, robots.txt directives, per-page keywords, and Social Share (og:image) photos."
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4" /> {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* Google Search Console & Sitemap Inspector */}
      {seoConfig && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 mb-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
            <div>
              <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
                <SearchCheck className="w-4 h-4 text-[#E51B2A]" />
                Google Search Console &amp; Robots.txt Configuration
              </h2>
              <p className="text-[12px] text-neutral-500 mt-0.5">
                Paste your Google Search Console verification token or the full{' '}
                <code>&lt;meta name=&quot;google-site-verification&quot; ... /&gt;</code> tag, plus
                optional <code>robots.txt</code> rules.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveGoogleIntegration}
              disabled={savingGlobal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[12.5px] font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savingGlobal ? 'Saving...' : 'Save SEO & Robots Settings'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Google Site Verification Key / Meta Tag
              </label>
              <input
                type="text"
                value={seoConfig.googleSiteVerification}
                onChange={(e) =>
                  setSeoConfig({ ...seoConfig, googleSiteVerification: e.target.value })
                }
                placeholder="e.g. abc123XYZ... or full <meta ...> tag"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Bing Webmaster Verification (Optional)
              </label>
              <input
                type="text"
                value={seoConfig.bingSiteVerification || ''}
                onChange={(e) =>
                  setSeoConfig({ ...seoConfig, bingSiteVerification: e.target.value })
                }
                placeholder="msvalidate.01 token"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Google Analytics 4 ID (Optional)
              </label>
              <input
                type="text"
                value={seoConfig.googleAnalyticsId || ''}
                onChange={(e) =>
                  setSeoConfig({ ...seoConfig, googleAnalyticsId: e.target.value })
                }
                placeholder="G-XXXXXXXXXX"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
              Extra Robots.txt Directives (Optional)
            </label>
            <textarea
              rows={3}
              value={seoConfig.robotsTxtExtra || ''}
              onChange={(e) => setSeoConfig({ ...seoConfig, robotsTxtExtra: e.target.value })}
              placeholder={'# Example custom rules appended to /robots.txt\nDisallow: /private-drafts/'}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[12.5px] font-mono"
            />
          </div>

          <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-3 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-bold text-neutral-800">
                  Live XML Sitemap &amp; Robots.txt Endpoints
                </p>
                <p className="text-neutral-500">
                  Indexed URLs in Sitemap:{' '}
                  <strong>{6 + brands.length + articles.length}</strong> (Core Pages + {brands.length}{' '}
                  Brands + {articles.length} News Articles with Images)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadEndpointPreview('sitemap')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                    previewKind === 'sitemap'
                      ? 'bg-[#121316] text-white border-[#121316]'
                      : 'bg-white border-neutral-300 text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A]'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  {previewKind === 'sitemap' ? 'Hide Sitemap Preview' : 'Preview Sitemap'}
                </button>
                <button
                  type="button"
                  onClick={() => void loadEndpointPreview('robots')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                    previewKind === 'robots'
                      ? 'bg-[#121316] text-white border-[#121316]'
                      : 'bg-white border-neutral-300 text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {previewKind === 'robots' ? 'Hide Robots Preview' : 'Preview Robots.txt'}
                </button>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-neutral-300 font-semibold text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A]"
                >
                  <Globe className="w-3.5 h-3.5" /> /sitemap.xml
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-neutral-300 font-semibold text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A]"
                >
                  /robots.txt
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {previewKind && (
              <div className="rounded-lg border border-neutral-200 bg-[#121316] text-neutral-100 p-3.5 overflow-x-auto">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                  {previewKind === 'sitemap' ? 'GET /sitemap.xml' : 'GET /robots.txt'}
                </p>
                <pre className="text-[11.5px] leading-relaxed font-mono whitespace-pre-wrap max-h-72 overflow-y-auto">
                  {loadingPreview ? 'Loading endpoint output...' : previewText}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Per-Route SEO + Social Share Photo Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-neutral-600 uppercase tracking-wider">
              Page Routes ({routes.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                const fresh: PageSeoRecord = {
                  id: `seo-${Date.now()}`,
                  routePath: '/new-page',
                  pageLabel: 'Custom Route',
                  metaTitle: '',
                  metaDescription: '',
                  keywords: '',
                  ogImageUrl: '',
                  canonicalPath: '/new-page',
                  robots: 'index, follow',
                };
                setSelectedId(fresh.id);
                setDraft(fresh);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E51B2A] text-white text-[12px] font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Route
            </button>
          </div>
          <div className="space-y-2">
            {routes.map((r) => {
              const active = r.id === selectedId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(r.id);
                    setDraft(structuredClone(r));
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#121316] text-white border-[#121316] shadow-md'
                      : 'bg-white text-neutral-900 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <p className="text-[13.5px] font-bold">{r.pageLabel}</p>
                  <p className={`text-[12px] ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                    {r.routePath}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {draft && (
          <div className="lg:col-span-8 bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div>
                <h2 className="text-[17px] font-bold text-neutral-900">
                  Route Metadata: {draft.routePath}
                </h2>
                <p className="text-[12px] text-neutral-500">
                  Canonical URL: {siteOrigin}
                  {normalizeRoutePath(draft.canonicalPath || draft.routePath)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setError('');
                    setNotice('');
                    try {
                      await deletePageSeoRoute(draft.id);
                      await refreshBootstrap(true);
                      setSelectedId('');
                      setDraft(null);
                      setNotice(`Removed SEO route "${draft.routePath}".`);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Failed to delete SEO route.');
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 text-[#E51B2A] text-[12.5px] font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
                <button
                  type="button"
                  onClick={handleSaveRoute}
                  disabled={savingRoute}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E51B2A] text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingRoute ? 'Saving...' : 'Save SEO Profile'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Page Label
                </label>
                <input
                  type="text"
                  value={draft.pageLabel}
                  onChange={(e) => setDraft({ ...draft, pageLabel: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Route Path (e.g., /brands)
                </label>
                <input
                  type="text"
                  value={draft.routePath}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      routePath: e.target.value,
                      canonicalPath: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Meta Title (Google Search Headline)
              </label>
              <input
                type="text"
                value={draft.metaTitle || ''}
                onChange={(e) => setDraft({ ...draft, metaTitle: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Meta Description
              </label>
              <textarea
                rows={3}
                value={draft.metaDescription || ''}
                onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  SEO Keywords (Comma-separated)
                </label>
                <input
                  type="text"
                  value={draft.keywords || ''}
                  onChange={(e) => setDraft({ ...draft, keywords: e.target.value })}
                  placeholder="360 management, corporate solutions, ..."
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Robots Directive
                </label>
                <select
                  value={draft.robots || 'index, follow'}
                  onChange={(e) => setDraft({ ...draft, robots: e.target.value })}
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                >
                  <option value="index, follow">index, follow (Public Search)</option>
                  <option value="noindex, nofollow">noindex, nofollow (Hidden)</option>
                </select>
              </div>
            </div>

            <ImageFieldControl
              label="Social Link Share Preview Photo (og:image / twitter:image)"
              value={draft.ogImageUrl || ''}
              onChange={(url) => setDraft({ ...draft, ogImageUrl: url })}
              folder="social-share"
              helperText="Displayed automatically when this page link is shared on WhatsApp, LinkedIn, Facebook, or X."
            />
          </div>
        )}
      </div>
    </AdminShell>
  );
};
export default AdminSeoPage;
