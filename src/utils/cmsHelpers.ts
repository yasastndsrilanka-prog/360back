import type {
  CmsBrandEntity,
  CmsNewsArticle,
  PageSeoRecord,
  SeoFields,
  StatBarItem,
} from '../types/cms';

/**
 * Normalizes a custom URL slug into a clean, lowercase, SEO-safe segment.
 */
export function sanitizeSlug(input: string, fallback = 'item'): string {
  const cleaned = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return cleaned || fallback;
}

/**
 * Normalizes a route path for canonical URLs (always starts with `/`, no query/hash injection).
 */
export function normalizeRoutePath(routePath: string): string {
  const raw = String(routePath || '/').trim().split('?')[0].split('#')[0];
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  const collapsed = withLeading.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed || '/';
}

/**
 * Strips any legacy `/site` mount prefix so active-nav states and SEO canonicals
 * always resolve to clean root paths (e.g. `/site/news/post` -> `/news/post`).
 */
export function stripSitePrefix(pathname: string): string {
  const normalized = normalizeRoutePath(pathname);
  if (normalized === '/site') return '/';
  if (normalized.startsWith('/site/')) {
    return normalized.slice('/site'.length) || '/';
  }
  return normalized;
}

/**
 * Resolves public website navigation targets into clean, safe root-level SEO paths
 * while rejecting unsafe URL schemes (`javascript:`, `vbscript:`, `data:`).
 */
export function resolvePublicSitePath(to: string): string {
  const trimmed = String(to || '').trim();
  if (!trimmed) return '/';

  if (trimmed.startsWith('#')) {
    return trimmed;
  }

  if (
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    /^tel:/i.test(trimmed)
  ) {
    return sanitizeSafeUrl(trimmed, { allowMailtoTel: true }) || '/';
  }

  // Block protocol-relative URLs and unsafe schemes like javascript:, vbscript:, data:
  if (trimmed.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return '/';
  }

  if (trimmed === '/site') return '/';
  if (trimmed.startsWith('/site/')) return trimmed.slice('/site'.length) || '/';
  if (trimmed.startsWith('/site#')) return `/${trimmed.slice('/site'.length)}`;
  if (trimmed.startsWith('/')) return trimmed;
  return `/${trimmed}`;
}

/**
 * Validates external or local URLs to block `javascript:`, `vbscript:`, and unsafe `data:` schemes.
 */
export function sanitizeSafeUrl(
  url: string | undefined,
  options?: { allowMailtoTel?: boolean; allowDataImage?: boolean }
): string {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (options?.allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:' || protocol === 'http:') {
      return trimmed;
    }
    if (options?.allowMailtoTel && (protocol === 'mailto:' || protocol === 'tel:')) {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Computes displayed Red Stats Bar values, auto-syncing any stat with `autoBrandCount: true`
 * to the live count of active brands.
 */
export function computeEffectiveStats(
  stats: StatBarItem[],
  activeBrandCount: number
): StatBarItem[] {
  return [...stats]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((item) => ({
      ...item,
      value: item.autoBrandCount ? String(activeBrandCount) : item.value,
    }));
}

export interface ResolvedSeoMeta {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage?: string;
  keywords?: string;
  canonicalPath: string;
  robots: string;
}

/**
 * Merges page defaults, item-level SEO overrides, and global Page SEO table entries.
 */
export function resolveSeoMeta(
  routePath: string,
  defaults: {
    title: string;
    description: string;
    ogImage?: string;
    canonicalPath?: string;
  },
  pageSeoRecords: PageSeoRecord[],
  itemSeo?: SeoFields
): ResolvedSeoMeta {
  const normalizedTarget = normalizeRoutePath(routePath);
  const routeOverride = pageSeoRecords.find(
    (entry) => normalizeRoutePath(entry.routePath) === normalizedTarget
  );

  const merged: SeoFields = {
    ...(routeOverride ?? {}),
    ...(itemSeo ?? {}),
  };

  const pick = (primary?: string, secondary?: string, fallback = ''): string => {
    const a = (primary || '').trim();
    if (a) return a;
    const b = (secondary || '').trim();
    if (b) return b;
    return fallback;
  };

  const title = pick(itemSeo?.metaTitle, routeOverride?.metaTitle, defaults.title);
  const description = pick(
    itemSeo?.metaDescription,
    routeOverride?.metaDescription,
    defaults.description
  );
  const ogTitle = pick(itemSeo?.ogTitle, routeOverride?.ogTitle, title);
  const ogDescription = pick(itemSeo?.ogDescription, routeOverride?.ogDescription, description);
  const ogImage = pick(itemSeo?.ogImageUrl, routeOverride?.ogImageUrl, defaults.ogImage || '');
  const keywords = pick(itemSeo?.keywords, routeOverride?.keywords, '');
  const canonicalPath = normalizeRoutePath(
    pick(itemSeo?.canonicalPath, routeOverride?.canonicalPath, defaults.canonicalPath || routePath)
  );
  const robots = pick(merged.robots, routeOverride?.robots, 'index, follow');

  return {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage: ogImage || undefined,
    keywords: keywords || undefined,
    canonicalPath,
    robots,
  };
}

/**
 * Extracts a clean verification token whether the admin pasted just the code
 * or the entire `<meta name="google-site-verification" content="..." />` snippet.
 */
export function extractSiteVerificationToken(rawValue: string | undefined): string {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return '';
  const contentMatch = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  if (contentMatch && contentMatch[1]) {
    return contentMatch[1].trim().slice(0, 200);
  }
  return trimmed.replace(/[<>"'`]/g, '').trim().slice(0, 200);
}

export function filterBrandsByCategory(
  brands: CmsBrandEntity[],
  categoryId: string
): CmsBrandEntity[] {
  const active = brands
    .filter((b) => b.isActive !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  if (!categoryId || categoryId === 'all') return active;
  return active.filter((b) => b.categoryId === categoryId || b.brandGroup === categoryId);
}

export function filterNewsByCategory(
  articles: CmsNewsArticle[],
  categoryLabel: string
): CmsNewsArticle[] {
  const published = articles.filter((a) => a.isPublished !== false);
  if (!categoryLabel || categoryLabel === 'All') return published;
  const target = categoryLabel.toLowerCase();
  return published.filter(
    (a) =>
      a.category.toLowerCase() === target ||
      (Array.isArray(a.categories) && a.categories.some((c) => c.toLowerCase() === target))
  );
}

export function filterNewsByBrand(
  articles: CmsNewsArticle[],
  brandId: string
): CmsNewsArticle[] {
  const published = articles.filter((a) => a.isPublished !== false);
  if (!brandId || brandId === 'all') return published;
  return published.filter(
    (a) =>
      a.brandId === brandId ||
      (Array.isArray(a.brandIds) && a.brandIds.includes(brandId))
  );
}

