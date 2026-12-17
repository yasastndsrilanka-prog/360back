import type {
  CmsBrandEntity,
  CmsNewsArticle,
  CmsPublicData,
  EnquiryRecord,
  FeedbackEntity,
  MediaLibraryItem,
  PageSeoRecord,
} from '../types/cms';
import type { ClientEntity } from '../data/clients';

export type HealthSeverity = 'critical' | 'warning' | 'good';

export interface CmsHealthItem {
  id: string;
  title: string;
  detail: string;
  severity: HealthSeverity;
  targetPath: string;
  actionLabel: string;
  count?: number;
}

export interface SeoLengthEvaluation {
  titleLength: number;
  titleStatus: 'empty' | 'short' | 'optimal' | 'long';
  titleHint: string;
  descriptionLength: number;
  descriptionStatus: 'empty' | 'short' | 'optimal' | 'long';
  descriptionHint: string;
}

export interface CommandSearchItem {
  id: string;
  kind: 'page' | 'brand' | 'news' | 'client' | 'feedback' | 'seo' | 'enquiry' | 'media';
  title: string;
  subtitle: string;
  href: string;
  keywords: string;
}

export interface CommandSearchSource {
  cms: CmsPublicData;
  enquiries: EnquiryRecord[];
  media: MediaLibraryItem[];
}

export function estimateReadTime(paragraphs: string[], shortIntro = ''): string {
  const combined = [shortIntro, ...paragraphs]
    .join(' ')
    .replace(/\*\*|__|[*_`]/g, ' ')
    .trim();
  if (!combined) return '1 min read';
  const words = combined.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 210));
  return `${minutes} min read`;
}

export function formatFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function evaluateSeoLengths(title: string, description: string): SeoLengthEvaluation {
  const t = title.trim();
  const d = description.trim();
  const titleLength = t.length;
  const descriptionLength = d.length;

  let titleStatus: SeoLengthEvaluation['titleStatus'] = 'optimal';
  let titleHint = 'Ideal length (30–60 chars)';
  if (titleLength === 0) {
    titleStatus = 'empty';
    titleHint = 'Missing meta title';
  } else if (titleLength < 30) {
    titleStatus = 'short';
    titleHint = 'A bit short — aim for 35–60 chars';
  } else if (titleLength > 60) {
    titleStatus = 'long';
    titleHint = 'May truncate in Google search (> 60 chars)';
  }

  let descriptionStatus: SeoLengthEvaluation['descriptionStatus'] = 'optimal';
  let descriptionHint = 'Ideal length (110–160 chars)';
  if (descriptionLength === 0) {
    descriptionStatus = 'empty';
    descriptionHint = 'Missing meta description';
  } else if (descriptionLength < 110) {
    descriptionStatus = 'short';
    descriptionHint = 'Could be richer — aim for 120–160 chars';
  } else if (descriptionLength > 160) {
    descriptionStatus = 'long';
    descriptionHint = 'May truncate in search results (> 160 chars)';
  }

  return {
    titleLength,
    titleStatus,
    titleHint,
    descriptionLength,
    descriptionStatus,
    descriptionHint,
  };
}

export function computeCmsHealthChecks(
  cms: CmsPublicData,
  enquiries: EnquiryRecord[]
): CmsHealthItem[] {
  const checks: CmsHealthItem[] = [];

  const newEnquiries = enquiries.filter((e) => e.status === 'new');
  if (newEnquiries.length > 0) {
    checks.push({
      id: 'pending-enquiries',
      title: `${newEnquiries.length} new corporate ${newEnquiries.length === 1 ? 'enquiry' : 'enquiries'} awaiting review`,
      detail: 'Respond quickly or update status so leads are tracked accurately.',
      severity: 'critical',
      targetPath: '/enquiries',
      actionLabel: 'Open Inbox',
      count: newEnquiries.length,
    });
  }

  const clientsMissingLogos = cms.clients.filter(
    (c: ClientEntity) => c.isActive !== false && !c.logoUrl?.trim()
  );
  if (clientsMissingLogos.length > 0) {
    checks.push({
      id: 'clients-missing-logos',
      title: `${clientsMissingLogos.length} active client ${clientsMissingLogos.length === 1 ? 'partner lacks' : 'partners lack'} a logo image`,
      detail: `Missing on: ${clientsMissingLogos
        .slice(0, 3)
        .map((c) => c.name)
        .join(', ')}${clientsMissingLogos.length > 3 ? ` +${clientsMissingLogos.length - 3} more` : ''}.`,
      severity: 'warning',
      targetPath: '/clients',
      actionLabel: 'Upload Logos',
      count: clientsMissingLogos.length,
    });
  }

  const brandsMissingSeo = cms.brands.filter(
    (b: CmsBrandEntity) =>
      b.isActive !== false && (!b.seo?.metaTitle?.trim() || !b.seo?.metaDescription?.trim())
  );
  if (brandsMissingSeo.length > 0) {
    checks.push({
      id: 'brands-missing-seo',
      title: `${brandsMissingSeo.length} active ${brandsMissingSeo.length === 1 ? 'brand needs' : 'brands need'} SEO meta title or description`,
      detail: 'Complete brand SEO fields for stronger Google search snippets.',
      severity: 'warning',
      targetPath: '/brands',
      actionLabel: 'Edit Brands',
      count: brandsMissingSeo.length,
    });
  }

  const draftArticles = cms.news.filter((n: CmsNewsArticle) => n.isPublished === false);
  if (draftArticles.length > 0) {
    checks.push({
      id: 'draft-articles',
      title: `${draftArticles.length} journal ${draftArticles.length === 1 ? 'article is' : 'articles are'} saved as Draft`,
      detail: 'Review and publish when ready so updates appear on the public website.',
      severity: 'warning',
      targetPath: '/news',
      actionLabel: 'Review Drafts',
      count: draftArticles.length,
    });
  }

  const seoMissingOg = cms.pageSeo.filter(
    (p: PageSeoRecord) => !p.metaTitle?.trim() || !p.metaDescription?.trim()
  );
  if (seoMissingOg.length > 0) {
    checks.push({
      id: 'seo-incomplete-routes',
      title: `${seoMissingOg.length} SEO ${seoMissingOg.length === 1 ? 'route has' : 'routes have'} incomplete meta tags`,
      detail: 'Fill meta titles and descriptions to improve click-through rates.',
      severity: 'warning',
      targetPath: '/seo',
      actionLabel: 'Fix SEO',
      count: seoMissingOg.length,
    });
  }

  if (!cms.settings.seoIntegration?.googleSiteVerification?.trim()) {
    checks.push({
      id: 'google-verification-missing',
      title: 'Google Search Console verification token not set',
      detail: 'Add your verification code to connect sitemap & search indexing.',
      severity: 'warning',
      targetPath: '/seo',
      actionLabel: 'Configure SEO',
    });
  }

  if (checks.length === 0) {
    checks.push({
      id: 'all-healthy',
      title: 'All core CMS content, logos, and SEO routes are complete',
      detail: 'No missing metadata or unreviewed enquiries detected across active records.',
      severity: 'good',
      targetPath: '/preview',
      actionLabel: 'Preview Site',
    });
  }

  return checks;
}

const STATIC_PORTAL_PAGES: CommandSearchItem[] = [
  {
    id: 'page-overview',
    kind: 'page',
    title: 'Overview Dashboard',
    subtitle: 'KPIs, Content Health & Recent Activity',
    href: '/overview',
    keywords: 'home dashboard stats health activity backup',
  },
  {
    id: 'page-site-pages',
    kind: 'page',
    title: 'Site & Pages',
    subtitle: 'Branding, Home Hero, About Model, Enquiry Form, Contact & WhatsApp',
    href: '/site-pages',
    keywords: 'settings logos hero about enquiry form whatsapp socials team tablet',
  },
  {
    id: 'page-brands',
    kind: 'page',
    title: 'Brands Manager',
    subtitle: 'Divisions, categories, capabilities, galleries & brand SEO',
    href: '/brands',
    keywords: 'brands divisions portfolio categories',
  },
  {
    id: 'page-news',
    kind: 'page',
    title: 'News & Journal',
    subtitle: 'Articles, press briefings, categories & live preview',
    href: '/news',
    keywords: 'news journal blog press articles',
  },
  {
    id: 'page-clients',
    kind: 'page',
    title: 'Clients & Feedbacks',
    subtitle: 'Client logos, partner links & verified testimonials',
    href: '/clients',
    keywords: 'clients partners logos testimonials feedbacks reviews',
  },
  {
    id: 'page-seo',
    kind: 'page',
    title: 'SEO & Routes',
    subtitle: 'Meta tags, SERP preview, sitemap.xml & robots.txt',
    href: '/seo',
    keywords: 'seo sitemap robots google analytics verification meta og',
  },
  {
    id: 'page-enquiries',
    kind: 'page',
    title: 'Enquiries Inbox',
    subtitle: 'Corporate leads, statuses, notes & Excel export',
    href: '/enquiries',
    keywords: 'enquiries leads inbox contact messages excel',
  },
  {
    id: 'page-media',
    kind: 'page',
    title: 'Media Library',
    subtitle: 'Upload images & videos, inspect & copy asset URLs',
    href: '/media',
    keywords: 'media images videos uploads storage library files',
  },
  {
    id: 'page-users',
    kind: 'page',
    title: 'CMS Users & Backups',
    subtitle: 'Roles, password management & JSON backup/restore',
    href: '/users',
    keywords: 'users admins roles password backup restore export import',
  },
  {
    id: 'page-preview',
    kind: 'page',
    title: 'Website Preview',
    subtitle: 'Live responsive desktop/tablet/mobile website preview',
    href: '/preview',
    keywords: 'preview live website responsive iframe',
  },
];

export function buildCommandSearchIndex(source: CommandSearchSource): CommandSearchItem[] {
  const items: CommandSearchItem[] = [...STATIC_PORTAL_PAGES];

  for (const b of source.cms.brands) {
    items.push({
      id: `brand-${b.id}`,
      kind: 'brand',
      title: b.name,
      subtitle: `Brand · /brands/${b.slug}${b.isActive === false ? ' · Hidden' : ''}`,
      href: `/brands?select=${encodeURIComponent(b.id)}`,
      keywords: `${b.name} ${b.slug} ${b.cardTitle} ${b.shortCategory} ${b.tagline}`,
    });
  }

  for (const a of source.cms.news) {
    items.push({
      id: `news-${a.id}`,
      kind: 'news',
      title: a.title,
      subtitle: `Article · ${a.category} · ${a.isPublished ? 'Live' : 'Draft'}`,
      href: `/news?select=${encodeURIComponent(a.id)}`,
      keywords: `${a.title} ${a.slug} ${a.category} ${a.divisionName}`,
    });
  }

  for (const c of source.cms.clients) {
    items.push({
      id: `client-${c.id}`,
      kind: 'client',
      title: c.name,
      subtitle: `Client Partner · ${c.subtitle || 'Partner'}`,
      href: `/clients?client=${encodeURIComponent(c.id)}`,
      keywords: `${c.name} ${c.subtitle || ''} ${c.slug}`,
    });
  }

  for (const f of source.cms.feedbacks as FeedbackEntity[]) {
    items.push({
      id: `feedback-${f.id}`,
      kind: 'feedback',
      title: `${f.company} — ${f.author}`,
      subtitle: `Client Feedback · ${f.role}`,
      href: `/clients?feedback=${encodeURIComponent(f.id)}`,
      keywords: `${f.company} ${f.author} ${f.role} ${f.quote}`,
    });
  }

  for (const s of source.cms.pageSeo) {
    items.push({
      id: `seo-${s.id}`,
      kind: 'seo',
      title: `${s.pageLabel} (${s.routePath})`,
      subtitle: `SEO Route · ${s.metaTitle || 'No meta title'}`,
      href: `/seo?select=${encodeURIComponent(s.id)}`,
      keywords: `${s.pageLabel} ${s.routePath} ${s.metaTitle || ''}`,
    });
  }

  for (const e of source.enquiries.slice(0, 60)) {
    items.push({
      id: `enquiry-${e.id}`,
      kind: 'enquiry',
      title: `${e.fullName} — ${e.companyName}`,
      subtitle: `Enquiry · ${e.referenceId} · ${e.status.replace('_', ' ')}`,
      href: `/enquiries?q=${encodeURIComponent(e.referenceId)}`,
      keywords: `${e.fullName} ${e.companyName} ${e.corporateEmail} ${e.referenceId} ${e.interestedService}`,
    });
  }

  for (const m of source.media.slice(0, 60)) {
    items.push({
      id: `media-${m.id}`,
      kind: 'media',
      title: m.name,
      subtitle: `Media (${m.mediaType}) · ${m.folder}`,
      href: `/media?q=${encodeURIComponent(m.name)}`,
      keywords: `${m.name} ${m.folder} ${m.url}`,
    });
  }

  return items;
}

export function filterCommandSearch(
  items: CommandSearchItem[],
  rawQuery: string,
  limit = 18
): CommandSearchItem[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return items.slice(0, limit);
  }
  const tokens = query.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: CommandSearchItem; score: number }> = [];

  for (const item of items) {
    const titleLower = item.title.toLowerCase();
    const haystack = `${titleLower} ${item.subtitle.toLowerCase()} ${item.keywords.toLowerCase()}`;
    if (!tokens.every((tok) => haystack.includes(tok))) continue;

    let score = 0;
    if (titleLower === query) score += 100;
    else if (titleLower.startsWith(query)) score += 60;
    else if (titleLower.includes(query)) score += 35;
    if (item.kind === 'page') score += 15;
    scored.push({ item, score });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function validateBackupPayload(
  raw: unknown
): { ok: true; cms: Partial<CmsPublicData> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Backup file must be a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const candidate =
    obj.cms && typeof obj.cms === 'object' && !Array.isArray(obj.cms)
      ? (obj.cms as Record<string, unknown>)
      : obj;

  if (!candidate.settings || typeof candidate.settings !== 'object' || Array.isArray(candidate.settings)) {
    return {
      ok: false,
      error: 'Backup JSON is missing a valid "cms.settings" object.',
    };
  }

  const arrayKeys = [
    'brands',
    'news',
    'clients',
    'feedbacks',
    'pageSeo',
    'brandCategories',
    'newsCategories',
  ] as const;

  for (const key of arrayKeys) {
    if (candidate[key] !== undefined && !Array.isArray(candidate[key])) {
      return {
        ok: false,
        error: `Backup field "${key}" must be an array.`,
      };
    }
  }

  // Strip any unexpected authentication or prototype pollution keys
  const safeCms: Partial<CmsPublicData> = {
    settings: candidate.settings as CmsPublicData['settings'],
    brandCategories: candidate.brandCategories as CmsPublicData['brandCategories'],
    brands: candidate.brands as CmsPublicData['brands'],
    newsCategories: candidate.newsCategories as CmsPublicData['newsCategories'],
    news: candidate.news as CmsPublicData['news'],
    clients: candidate.clients as CmsPublicData['clients'],
    feedbacks: candidate.feedbacks as CmsPublicData['feedbacks'],
    pageSeo: candidate.pageSeo as CmsPublicData['pageSeo'],
    updatedAtIso:
      typeof candidate.updatedAtIso === 'string'
        ? candidate.updatedAtIso
        : new Date().toISOString(),
  };

  return { ok: true, cms: safeCms };
}
