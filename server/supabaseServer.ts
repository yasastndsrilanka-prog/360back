import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import type {
  BrandCategoryEntity,
  CmsBrandEntity,
  CmsNewsArticle,
  CmsPublicData,
  EnquiryRecord,
  FeedbackEntity,
  MediaLibraryItem,
  NewsCategoryEntity,
  PageSeoRecord,
  SiteSettings,
} from '../src/types/cms';
import type { ClientEntity } from '../src/data/clients';

export const DEFAULT_SUPABASE_URL = 'https://sxcjzmturppwznspfeti.supabase.co';
export const DEFAULT_SUPABASE_BUCKET = '360';

const PLACEHOLDER_RE = /^(my_|your_|replace_|change_me|todo|placeholder)/i;

async function withTimeout<T>(
  promise: PromiseLike<T>,
  ms: number,
  fallback: T | null = null
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race<T | null>([
      Promise.resolve(promise),
      new Promise<T | null>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function sanitizeSupabaseBucketName(rawBucket: string | undefined): string {
  const value = (rawBucket || '').trim();
  if (
    !value ||
    PLACEHOLDER_RE.test(value) ||
    /^https?:\/\//i.test(value) ||
    value.includes('/') ||
    value.includes(' ')
  ) {
    return DEFAULT_SUPABASE_BUCKET;
  }
  return value;
}

export function getResolvedSupabaseUrl(): string {
  const envUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl) && !PLACEHOLDER_RE.test(envUrl)) {
    return envUrl;
  }
  return DEFAULT_SUPABASE_URL;
}

export function getResolvedSupabaseBucket(): string {
  const envBucket =
    process.env.SUPABASE_STORAGE_BUCKET || process.env.VITE_SUPABASE_STORAGE_BUCKET || '';
  return sanitizeSupabaseBucketName(envBucket);
}

/**
 * Validates an optional external CMS Backend origin strictly to public HTTPS hosts,
 * blocking loopback, private RFC1918, and link-local metadata addresses against SSRF.
 */
export function validateSafeExternalBackendOrigin(rawUrl: string | undefined): string | null {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed || PLACEHOLDER_RE.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;

    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^0\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^fc00:/i.test(host) ||
      /^fe80:/i.test(host)
    ) {
      return null;
    }

    return parsed.origin;
  } catch {
    return null;
  }
}

export function getConfiguredCmsBackendOrigin(): string | null {
  return validateSafeExternalBackendOrigin(
    process.env.CMS_BACKEND_URL || process.env.VITE_CMS_API_URL
  );
}

export interface ServerSupabaseConfig {
  url: string;
  apiKey: string;
  bucket: string;
}

export function getServerSupabaseConfig(): ServerSupabaseConfig | null {
  const url = getResolvedSupabaseUrl();
  const apiKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || !/^https?:\/\//i.test(url) || !apiKey || PLACEHOLDER_RE.test(apiKey)) {
    return null;
  }

  return {
    url,
    apiKey,
    bucket: getResolvedSupabaseBucket(),
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedClientKey = '';

function getSupabasePublicReaderClient(): SupabaseClient | null {
  const cfg = getServerSupabaseConfig();
  if (!cfg) return null;

  const cacheSignature = `${cfg.url}|${cfg.apiKey.slice(0, 12)}|${cfg.apiKey.length}`;
  if (cachedClient && cachedClientKey === cacheSignature) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.apiKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        'X-Client-Info': '360-management-web-public/1.0',
      },
    },
  });
  cachedClientKey = cacheSignature;
  return cachedClient;
}

function resolveSupabaseMediaUrl(rawUrl: unknown, fallbackBucket?: string): string | undefined {
  const val = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!val) return undefined;
  if (/^(https?:\/\/|\/|data:)/i.test(val)) return val;

  const cleanPath = val.replace(/^\/+/, '');
  const baseUrl = getResolvedSupabaseUrl();
  const bucket = fallbackBucket || getResolvedSupabaseBucket();
  return `${baseUrl}/storage/v1/object/public/${bucket}/${cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`;
}

function fromBrandRow(r: Record<string, unknown>, idx: number): CmsBrandEntity {
  const group =
    r.brand_group === 'creative' ? 'creative' : r.brand_group === 'corporate' ? 'corporate' : 'other';
  const rawSeo =
    r.seo && typeof r.seo === 'object' ? { ...(r.seo as Record<string, unknown>) } : {};
  const portfolioBullets = Array.isArray(rawSeo._portfolioBullets)
    ? (rawSeo._portfolioBullets as string[])
    : Array.isArray(r.portfolio_bullets)
      ? (r.portfolio_bullets as string[])
      : undefined;
  const exploreLabel =
    typeof rawSeo._exploreLabel === 'string'
      ? rawSeo._exploreLabel
      : r.explore_label
        ? String(r.explore_label)
        : undefined;
  const externalUrl =
    typeof rawSeo._externalUrl === 'string'
      ? rawSeo._externalUrl
      : r.external_url
        ? String(r.external_url)
        : undefined;
  delete rawSeo._portfolioBullets;
  delete rawSeo._exploreLabel;
  delete rawSeo._externalUrl;

  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    cardTitle: String(r.card_title || String(r.name).toUpperCase()),
    cardSubtitle: String(r.card_subtitle || r.short_category || 'Business Solutions'),
    shortCategory: String(r.short_category || r.card_subtitle || 'Specialized Solutions'),
    brandGroup: group,
    categoryId: String(r.category_id || group || 'corporate'),
    tagline: String(r.tagline || ''),
    summary: String(r.summary || ''),
    overview: String(r.overview || ''),
    capabilities: Array.isArray(r.capabilities) ? (r.capabilities as CmsBrandEntity['capabilities']) : [],
    keyOutcomes: Array.isArray(r.key_outcomes) ? (r.key_outcomes as string[]) : [],
    idealFor: Array.isArray(r.ideal_for) ? (r.ideal_for as string[]) : [],
    portfolioBullets,
    exploreLabel,
    externalUrl,
    accentTint: String(r.accent_tint || '#E51B2A'),
    logoLightUrl: resolveSupabaseMediaUrl(r.logo_light_url, 'brand-logos'),
    logoDarkUrl: resolveSupabaseMediaUrl(r.logo_dark_url, 'brand-logos'),
    bannerImage: {
      src:
        resolveSupabaseMediaUrl(r.banner_image_url) ||
        '/assets/images/journal-corporate-overview.jpg',
      alt: String(r.banner_image_alt || `${String(r.name)} banner`),
      focalPointClass: String(r.banner_focal_point || 'object-center'),
    },
    gallery: Array.isArray(r.gallery) ? (r.gallery as CmsBrandEntity['gallery']) : [],
    seo: rawSeo as CmsBrandEntity['seo'],
    displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    isActive: r.is_active !== false,
  };
}

function fromNewsRow(r: Record<string, unknown>): CmsNewsArticle {
  const rawSeo =
    r.seo && typeof r.seo === 'object' ? { ...(r.seo as Record<string, unknown>) } : {};
  const embeddedLogo =
    typeof rawSeo._logoUrl === 'string' && rawSeo._logoUrl.trim()
      ? resolveSupabaseMediaUrl(rawSeo._logoUrl.trim())
      : undefined;
  const embeddedBrandIds = Array.isArray(rawSeo._brandIds)
    ? (rawSeo._brandIds as string[]).filter(Boolean)
    : undefined;
  const embeddedCategories = Array.isArray(rawSeo._categories)
    ? (rawSeo._categories as string[]).filter(Boolean)
    : undefined;
  delete rawSeo._logoUrl;
  delete rawSeo._brandIds;
  delete rawSeo._categories;

  const primaryCategory = String(r.category || 'Corporate Structure');
  const primaryBrandId = String(r.brand_id || '360');

  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    category: primaryCategory,
    categories: embeddedCategories && embeddedCategories.length > 0 ? embeddedCategories : [primaryCategory],
    divisionName: String(r.division_name || '360 Management'),
    brandId: primaryBrandId,
    brandIds: embeddedBrandIds && embeddedBrandIds.length > 0 ? embeddedBrandIds : [primaryBrandId],
    logoUrl: embeddedLogo,
    publishedAt: String(r.published_at || '2026-01-01'),
    publishedLabel: String(r.published_label || 'Official Group Briefing'),
    readTime: String(r.read_time || '3 min read'),
    isSampleEntry: Boolean(r.is_sample_entry),
    isPublished: r.is_published !== false,
    coverImage: {
      src:
        resolveSupabaseMediaUrl(r.cover_image_url) ||
        '/assets/images/journal-corporate-overview.jpg',
      alt: String(r.cover_image_alt || String(r.title)),
      focalPointClass: String(r.cover_focal_point || 'object-center'),
    },
    shortIntro: String(r.short_intro || ''),
    content: Array.isArray(r.content) ? (r.content as string[]) : [],
    keyHighlights: Array.isArray(r.key_highlights) ? (r.key_highlights as string[]) : [],
    gallery: Array.isArray(r.gallery) ? (r.gallery as CmsNewsArticle['gallery']) : [],
    relatedSlugs: Array.isArray(r.related_slugs) ? (r.related_slugs as string[]) : [],
    seo: rawSeo as CmsNewsArticle['seo'],
  };
}

function fromClientRow(r: Record<string, unknown>, idx: number): ClientEntity {
  const rawLogo = r.logo_url ?? r.image_url ?? r.logo;
  return {
    id: String(r.id),
    slug: String(r.slug || r.id),
    name: String(r.name),
    subtitle: r.subtitle ? String(r.subtitle) : '',
    accentColor: String(r.accent_color || '#1c4779'),
    logoUrl: resolveSupabaseMediaUrl(rawLogo, 'client-logos'),
    websiteUrl: r.website_url ? String(r.website_url) : undefined,
    displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    isActive: r.is_active !== false,
  };
}

function fromFeedbackRow(r: Record<string, unknown>, idx: number): FeedbackEntity {
  const rawAvatar = r.avatar_url ?? r.photo_url ?? r.image_url;
  return {
    id: String(r.id),
    company: String(r.company),
    quote: String(r.quote),
    author: String(r.author),
    role: String(r.role || 'Client Partner'),
    initials: String(r.initials || 'CM'),
    avatarUrl: resolveSupabaseMediaUrl(rawAvatar, 'clients'),
    displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    isActive: r.is_active !== false,
  };
}

function fromSeoRow(r: Record<string, unknown>): PageSeoRecord {
  return {
    id: String(r.id),
    routePath: String(r.route_path),
    pageLabel: String(r.page_label || r.route_path),
    metaTitle: r.meta_title ? String(r.meta_title) : '',
    metaDescription: r.meta_description ? String(r.meta_description) : '',
    ogTitle: r.og_title ? String(r.og_title) : '',
    ogDescription: r.og_description ? String(r.og_description) : '',
    ogImageUrl: resolveSupabaseMediaUrl(r.og_image_url),
    keywords: r.keywords ? String(r.keywords) : '',
    canonicalPath: r.canonical_path ? String(r.canonical_path) : String(r.route_path),
    robots: r.robots ? String(r.robots) : 'index, follow',
  };
}

/* -------------------------------------------------------------------------- */
/* PUBLIC & ADMIN HYDRATION & ENQUIRY SUBMISSION                              */
/* -------------------------------------------------------------------------- */

async function readCmsTablesFromSupabase(
  supabase: SupabaseClient,
  options: { includeInactive: boolean }
): Promise<Partial<CmsPublicData> | null> {
  try {
    const brandsQuery = supabase.from('brands').select('*');
    const newsQuery = supabase.from('news_articles').select('*');
    const clientsQuery = supabase.from('clients').select('*');
    const feedbacksQuery = supabase.from('feedbacks').select('*');

    if (!options.includeInactive) {
      brandsQuery.eq('is_active', true);
      newsQuery.eq('is_published', true);
      clientsQuery.eq('is_active', true);
      feedbacksQuery.eq('is_active', true);
    }

    const allResults = await withTimeout(
      Promise.all([
        supabase.from('cms_settings').select('id, settings, updated_at').eq('id', 'global').maybeSingle(),
        supabase.from('brand_categories').select('*').order('display_order', { ascending: true }),
        brandsQuery.order('display_order', { ascending: true }),
        supabase.from('news_categories').select('*').order('display_order', { ascending: true }),
        newsQuery.order('published_at', { ascending: false }),
        clientsQuery.order('display_order', { ascending: true }),
        feedbacksQuery.order('display_order', { ascending: true }),
        supabase.from('page_seo').select('*'),
      ]),
      4500,
      null
    );
    if (!allResults) return null;

    const [
      settingsRes,
      brandCatsRes,
      brandsRes,
      newsCatsRes,
      newsRes,
      clientsRes,
      feedbacksRes,
      seoRes,
    ] = allResults;

    if (settingsRes.error && brandsRes.error && clientsRes.error) {
      return null;
    }

    const partial: Partial<CmsPublicData> = {
      updatedAtIso: settingsRes.data?.updated_at
        ? String(settingsRes.data.updated_at)
        : new Date().toISOString(),
    };

    if (settingsRes.data?.settings) {
      partial.settings = settingsRes.data.settings as SiteSettings;
    }
    if (!brandCatsRes.error && Array.isArray(brandCatsRes.data) && brandCatsRes.data.length > 0) {
      partial.brandCategories = brandCatsRes.data.map((r, idx): BrandCategoryEntity => ({
        id: String(r.id),
        slug: String(r.slug),
        label: String(r.label),
        displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
      }));
    }
    if (!brandsRes.error && Array.isArray(brandsRes.data) && brandsRes.data.length > 0) {
      partial.brands = brandsRes.data.map((r, idx) => fromBrandRow(r as Record<string, unknown>, idx));
    }
    if (!newsCatsRes.error && Array.isArray(newsCatsRes.data) && newsCatsRes.data.length > 0) {
      partial.newsCategories = newsCatsRes.data.map((r, idx): NewsCategoryEntity => ({
        id: String(r.id),
        slug: String(r.slug),
        label: String(r.label),
        displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
      }));
    }
    if (!newsRes.error && Array.isArray(newsRes.data) && newsRes.data.length > 0) {
      partial.news = newsRes.data.map((r) => fromNewsRow(r as Record<string, unknown>));
    }
    if (!clientsRes.error && Array.isArray(clientsRes.data) && clientsRes.data.length > 0) {
      partial.clients = clientsRes.data.map((r, idx) => fromClientRow(r as Record<string, unknown>, idx));
    }
    if (!feedbacksRes.error && Array.isArray(feedbacksRes.data) && feedbacksRes.data.length > 0) {
      partial.feedbacks = feedbacksRes.data.map((r, idx) =>
        fromFeedbackRow(r as Record<string, unknown>, idx)
      );
    }
    if (!seoRes.error && Array.isArray(seoRes.data) && seoRes.data.length > 0) {
      partial.pageSeo = seoRes.data.map((r) => fromSeoRow(r as Record<string, unknown>));
    }

    return partial;
  } catch {
    return null;
  }
}

export async function fetchPublicCmsFromSupabase(): Promise<Partial<CmsPublicData> | null> {
  const supabase = getSupabasePublicReaderClient();
  if (!supabase) return null;
  return readCmsTablesFromSupabase(supabase, { includeInactive: false });
}

export async function fetchAdminCmsFromSupabase(): Promise<Partial<CmsPublicData> | null> {
  const supabase = getSupabaseAdminWriterClient() || getSupabasePublicReaderClient();
  if (!supabase) return null;
  return readCmsTablesFromSupabase(supabase, { includeInactive: true });
}

export async function fetchPublicCmsFromBackendApi(): Promise<Partial<CmsPublicData> | null> {
  const origin = getConfiguredCmsBackendOrigin();
  if (!origin) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${origin}/api/cms/bootstrap`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<CmsPublicData>;
    return data && data.settings ? data : null;
  } catch {
    return null;
  }
}

export interface PublicEnquirySubmissionPayload {
  id: string;
  referenceId: string;
  fullName: string;
  companyName: string;
  corporateEmail: string;
  phoneNumber: string;
  interestedService: string;
  message: string;
  source: string;
  submittedAtIso: string;
}

export async function insertPublicEnquiryToSupabase(
  enquiry: PublicEnquirySubmissionPayload
): Promise<boolean> {
  const supabase = getSupabasePublicReaderClient();
  if (!supabase) return false;

  try {
    const { error } = await supabase.from('corporate_enquiries').insert({
      id: enquiry.id,
      reference_id: enquiry.referenceId,
      full_name: enquiry.fullName,
      company_name: enquiry.companyName,
      corporate_email: enquiry.corporateEmail,
      phone_number: enquiry.phoneNumber,
      interested_service: enquiry.interestedService,
      message: enquiry.message,
      status: 'new',
      notes: '',
      source: enquiry.source,
      submitted_at: enquiry.submittedAtIso,
      updated_at: enquiry.submittedAtIso,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function forwardPublicEnquiryToBackendApi(
  enquiry: Pick<
    PublicEnquirySubmissionPayload,
    'fullName' | 'companyName' | 'corporateEmail' | 'phoneNumber' | 'interestedService' | 'message'
  >
): Promise<{ referenceId?: string; submittedAtIso?: string } | null> {
  const origin = getConfiguredCmsBackendOrigin();
  if (!origin) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${origin}/api/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(enquiry),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as { referenceId?: string; submittedAtIso?: string };
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* OPTIONAL ADMIN WRITE HELPERS (ONLY WHEN SERVICE ROLE KEY IS CONFIGURED)    */
/* -------------------------------------------------------------------------- */

function getSupabaseAdminWriterClient(): SupabaseClient | null {
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (!secretKey || PLACEHOLDER_RE.test(secretKey)) return null;
  return createClient(getResolvedSupabaseUrl(), secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export async function syncSettingsToSupabase(settings: SiteSettings): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('cms_settings').upsert({
      id: 'global',
      settings,
      updated_at: new Date().toISOString(),
    });
  } catch {
    // Non-fatal sync
  }
}

export async function syncBrandToSupabase(brand: CmsBrandEntity): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('brands').upsert({
      id: brand.id,
      slug: brand.slug,
      name: brand.name,
      card_title: brand.cardTitle,
      card_subtitle: brand.cardSubtitle,
      short_category: brand.shortCategory,
      brand_group: brand.brandGroup,
      category_id: brand.categoryId,
      tagline: brand.tagline,
      summary: brand.summary,
      overview: brand.overview,
      capabilities: brand.capabilities,
      key_outcomes: brand.keyOutcomes,
      ideal_for: brand.idealFor,
      accent_tint: brand.accentTint,
      logo_light_url: brand.logoLightUrl || null,
      logo_dark_url: brand.logoDarkUrl || null,
      banner_image_url: brand.bannerImage.src,
      banner_image_alt: brand.bannerImage.alt,
      banner_focal_point: brand.bannerImage.focalPointClass || 'object-center',
      gallery: brand.gallery,
      seo: {
        ...(brand.seo || {}),
        _portfolioBullets: brand.portfolioBullets || [],
        _exploreLabel: brand.exploreLabel || '',
        _externalUrl: brand.externalUrl || '',
      },
      display_order: brand.displayOrder,
      is_active: brand.isActive !== false,
    });
  } catch {
    // Non-fatal sync
  }
}

export async function deleteBrandFromSupabase(brandId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('brands').delete().eq('id', brandId);
  } catch {
    // Non-fatal sync
  }
}

export async function syncNewsToSupabase(article: CmsNewsArticle): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('news_articles').upsert({
      id: article.id,
      slug: article.slug,
      title: article.title,
      category: article.category,
      division_name: article.divisionName,
      brand_id: article.brandId,
      published_at: article.publishedAt,
      published_label: article.publishedLabel,
      read_time: article.readTime,
      is_sample_entry: article.isSampleEntry ?? false,
      is_published: article.isPublished !== false,
      cover_image_url: article.coverImage.src,
      cover_image_alt: article.coverImage.alt,
      cover_focal_point: article.coverImage.focalPointClass || 'object-center',
      short_intro: article.shortIntro,
      content: article.content,
      key_highlights: article.keyHighlights,
      gallery: article.gallery,
      related_slugs: article.relatedSlugs,
      seo: {
        ...(article.seo || {}),
        _logoUrl: article.logoUrl || '',
        _brandIds: article.brandIds || [article.brandId],
        _categories: article.categories || [article.category],
      },
    });
  } catch {
    // Non-fatal sync
  }
}

export async function deleteNewsFromSupabase(newsId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('news_articles').delete().eq('id', newsId);
  } catch {
    // Non-fatal sync
  }
}

export async function syncBrandCategoryToSupabase(category: BrandCategoryEntity): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('brand_categories').upsert({
      id: category.id,
      slug: category.slug,
      label: category.label,
      display_order: category.displayOrder,
    });
  } catch {
    // Non-fatal sync
  }
}

export async function deleteBrandCategoryFromSupabase(categoryId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('brand_categories').delete().eq('id', categoryId);
  } catch {
    // Non-fatal sync
  }
}

export async function syncNewsCategoryToSupabase(category: NewsCategoryEntity): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('news_categories').upsert({
      id: category.id,
      slug: category.slug,
      label: category.label,
      display_order: category.displayOrder,
    });
  } catch {
    // Non-fatal sync
  }
}

export async function deleteNewsCategoryFromSupabase(categoryId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('news_categories').delete().eq('id', categoryId);
  } catch {
    // Non-fatal sync
  }
}

export async function syncClientToSupabase(clientEntity: ClientEntity): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    const { error } = await client.from('clients').upsert({
      id: clientEntity.id,
      slug: clientEntity.slug,
      name: clientEntity.name,
      subtitle: clientEntity.subtitle || '',
      accent_color: clientEntity.accentColor,
      logo_url: clientEntity.logoUrl || null,
      website_url: clientEntity.websiteUrl || null,
      display_order: clientEntity.displayOrder,
      is_active: clientEntity.isActive !== false,
    });
    if (error) {
      console.error('Supabase syncClient error:', error.message);
    }
  } catch {
    // Non-fatal sync
  }
}

export async function deleteClientFromSupabase(clientId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('clients').delete().eq('id', clientId);
  } catch {
    // Non-fatal sync
  }
}

export async function syncFeedbackToSupabase(feedback: FeedbackEntity): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    const payload: Record<string, unknown> = {
      id: feedback.id,
      company: feedback.company,
      quote: feedback.quote,
      author: feedback.author,
      role: feedback.role,
      initials: feedback.initials,
      avatar_url: feedback.avatarUrl || null,
      display_order: feedback.displayOrder,
      is_active: feedback.isActive !== false,
    };
    const { error } = await client.from('feedbacks').upsert(payload);
    if (error && /avatar_url/i.test(error.message || '')) {
      delete payload.avatar_url;
      await client.from('feedbacks').upsert(payload);
    } else if (error) {
      console.error('Supabase syncFeedback error:', error.message);
    }
  } catch {
    // Non-fatal sync
  }
}

export async function deleteFeedbackFromSupabase(feedbackId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('feedbacks').delete().eq('id', feedbackId);
  } catch {
    // Non-fatal sync
  }
}

export async function syncSeoToSupabase(seo: PageSeoRecord): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    const { error } = await client.from('page_seo').upsert({
      id: seo.id,
      route_path: seo.routePath,
      page_label: seo.pageLabel,
      meta_title: seo.metaTitle || '',
      meta_description: seo.metaDescription || '',
      og_title: seo.ogTitle || '',
      og_description: seo.ogDescription || '',
      og_image_url: seo.ogImageUrl || null,
      keywords: seo.keywords || '',
      canonical_path: seo.canonicalPath || seo.routePath,
      robots: seo.robots || 'index, follow',
    });
    if (error) {
      console.error('Supabase syncSeo error:', error.message);
    }
  } catch {
    // Non-fatal sync
  }
}

export async function deleteSeoFromSupabase(seoId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('page_seo').delete().eq('id', seoId);
  } catch {
    // Non-fatal sync
  }
}

export async function deleteEnquiryFromSupabase(enquiryId: string): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('corporate_enquiries').delete().eq('id', enquiryId);
  } catch {
    // Non-fatal sync
  }
}

export interface SupabaseAuthBackupState {
  rootAdminHash?: {
    email: string;
    fullName: string;
    passwordHash: string;
    claimedAtIso: string;
  };
  users?: Array<{
    id: string;
    fullName: string;
    email: string;
    role: 'super_admin' | 'editor' | 'viewer';
    isActive: boolean;
    isRootAdmin?: boolean;
    createdAtIso: string;
    passwordHash: string;
  }>;
}

export async function fetchAdminAuthBackupFromSupabase(): Promise<SupabaseAuthBackupState | null> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return null;
  try {
    const res = await withTimeout(
      client
        .from('cms_settings')
        .select('settings')
        .eq('id', 'cms_portal_auth')
        .maybeSingle(),
      2500,
      null
    );
    if (!res || res.error || !res.data?.settings || typeof res.data.settings !== 'object') return null;
    return res.data.settings as SupabaseAuthBackupState;
  } catch {
    return null;
  }
}

export async function syncAdminAuthBackupToSupabase(
  authState: SupabaseAuthBackupState
): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client.from('cms_settings').upsert({
      id: 'cms_portal_auth',
      settings: authState,
      updated_at: new Date().toISOString(),
    });
  } catch {
    // Non-fatal backup sync
  }
}

export async function fetchEnquiriesFromSupabase(): Promise<EnquiryRecord[] | null> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return null;
  try {
    const res = await withTimeout(
      client
        .from('corporate_enquiries')
        .select('*')
        .order('submitted_at', { ascending: false }),
      3500,
      null
    );
    if (!res || res.error || !Array.isArray(res.data)) return null;
    return res.data.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      referenceId: String(r.reference_id || ''),
      fullName: String(r.full_name || ''),
      companyName: String(r.company_name || ''),
      corporateEmail: String(r.corporate_email || ''),
      phoneNumber: String(r.phone_number || ''),
      interestedService: String(r.interested_service || ''),
      message: String(r.message || ''),
      status:
        r.status === 'resolved'
          ? 'resolved'
          : r.status === 'in_review'
            ? 'in_review'
            : 'new',
      notes: String(r.notes || ''),
      source: String(r.source || '360-management-web'),
      submittedAtIso: String(r.submitted_at || new Date().toISOString()),
      updatedAtIso: String(r.updated_at || new Date().toISOString()),
    }));
  } catch {
    return null;
  }
}

export async function updateEnquiryInSupabase(enquiry: EnquiryRecord): Promise<void> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return;
  try {
    await client
      .from('corporate_enquiries')
      .update({
        status: enquiry.status,
        notes: enquiry.notes,
        updated_at: enquiry.updatedAtIso,
      })
      .eq('id', enquiry.id);
  } catch {
    // Non-fatal sync
  }
}

/* -------------------------------------------------------------------------- */
/* SUPABASE STORAGE BUCKET & MEDIA LIBRARY HELPERS                            */
/* -------------------------------------------------------------------------- */

const ensuredBuckets = new Set<string>();

export function getSupabaseConnectionSummary(): {
  url: string;
  bucket: string;
  readConfigured: boolean;
  writeConfigured: boolean;
} {
  const readCfg = getServerSupabaseConfig();
  const writeClient = getSupabaseAdminWriterClient();
  return {
    url: getResolvedSupabaseUrl(),
    bucket: getResolvedSupabaseBucket(),
    readConfigured: Boolean(readCfg),
    writeConfigured: Boolean(writeClient),
  };
}

export async function ensureSupabaseStorageBucket(bucketName = getResolvedSupabaseBucket()): Promise<boolean> {
  if (ensuredBuckets.has(bucketName)) return true;
  const client = getSupabaseAdminWriterClient();
  if (!client) return false;

  try {
    const { data: existing, error: getErr } = await client.storage.getBucket(bucketName);
    if (existing && !getErr) {
      ensuredBuckets.add(bucketName);
      return true;
    }
    const { error: createErr } = await client.storage.createBucket(bucketName, {
      public: true,
      fileSizeLimit: 25 * 1024 * 1024,
    });
    if (!createErr || /already exists/i.test(createErr.message || '')) {
      ensuredBuckets.add(bucketName);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function uploadMediaToSupabaseStorage(params: {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  folder: string;
}): Promise<MediaLibraryItem | null> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return null;

  const bucket = getResolvedSupabaseBucket();
  const bucketReady = await ensureSupabaseStorageBucket(bucket);
  if (!bucketReady) return null;

  const safeFolder =
    String(params.folder || 'uploads')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'uploads';

  const lastDot = params.originalName.lastIndexOf('.');
  const extRaw = lastDot >= 0 ? params.originalName.slice(lastDot).toLowerCase() : '';
  const safeExt = /^\.[a-z0-9]{1,8}$/.test(extRaw) ? extRaw : '.bin';
  const rawBase = lastDot >= 0 ? params.originalName.slice(0, lastDot) : params.originalName || 'upload';
  const baseName =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'asset';

  const fileName = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${baseName}${safeExt}`;
  const storagePath = `${safeFolder}/${fileName}`;

  try {
    const { error: uploadErr } = await client.storage.from(bucket).upload(storagePath, params.buffer, {
      contentType: params.mimeType || 'application/octet-stream',
      upsert: false,
      cacheControl: '31536000',
    });
    if (uploadErr) {
      return null;
    }

    const { data: urlData } = client.storage.from(bucket).getPublicUrl(storagePath);
    const publicUrl = urlData?.publicUrl;
    if (!publicUrl) return null;

    const isVideo = params.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(safeExt);
    invalidateSupabaseMediaCache();
    return {
      id: `sb-${crypto.createHash('md5').update(storagePath).digest('hex').slice(0, 10)}`,
      name: fileName,
      url: publicUrl,
      folder: safeFolder,
      mediaType: isVideo ? 'video' : 'image',
      sizeBytes: params.buffer.length,
      uploadedAtIso: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

const MEDIA_CACHE_TTL_MS = 45_000;
let cachedCloudMedia: MediaLibraryItem[] | null = null;
let cachedCloudMediaAtMs = 0;
let activeMediaListPromise: Promise<MediaLibraryItem[]> | null = null;

export function invalidateSupabaseMediaCache(): void {
  cachedCloudMedia = null;
  cachedCloudMediaAtMs = 0;
}

export async function listMediaFromSupabaseStorage(
  forceRefresh = false
): Promise<MediaLibraryItem[]> {
  const adminClient = getSupabaseAdminWriterClient();
  const client = adminClient || getSupabasePublicReaderClient();
  if (!client) return [];

  const now = Date.now();
  if (!forceRefresh && cachedCloudMedia && now - cachedCloudMediaAtMs < MEDIA_CACHE_TTL_MS) {
    return cachedCloudMedia;
  }

  if (activeMediaListPromise && !forceRefresh) {
    return activeMediaListPromise;
  }

  activeMediaListPromise = (async () => {
    const configuredBucket = getResolvedSupabaseBucket();
    const candidateBuckets = new Set<string>();

    if (adminClient) {
      try {
        const listRes = await withTimeout(adminClient.storage.listBuckets(), 2000, null);
        if (Array.isArray(listRes?.data) && listRes.data.length > 0) {
          for (const b of listRes.data) {
            if (b?.name) candidateBuckets.add(b.name);
          }
        }
      } catch {
        // Fallback below
      }
    }

    if (candidateBuckets.size === 0) {
      candidateBuckets.add(configuredBucket);
      if (!adminClient) {
        candidateBuckets.add('client-logos');
        candidateBuckets.add('brand-logos');
      }
    }

    const items: MediaLibraryItem[] = [];
    const mediaExtRe = /\.(png|jpg|jpeg|webp|gif|svg|mp4|webm|mov)$/i;

    async function listBucketPrefix(bucket: string, prefix: string): Promise<string[]> {
      const discoveredSubfolders: string[] = [];
      try {
        const { data, error } = await client!.storage.from(bucket).list(prefix, {
          limit: 200,
          sortBy: { column: 'created_at', order: 'desc' },
        });
        if (error || !Array.isArray(data)) return discoveredSubfolders;

        for (const entry of data) {
          if (!entry.name || entry.name === '.emptyFolderPlaceholder') continue;
          if (entry.id === null) {
            discoveredSubfolders.push(prefix ? `${prefix}/${entry.name}` : entry.name);
            continue;
          }
          if (!mediaExtRe.test(entry.name)) continue;
          const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          const { data: urlData } = client!.storage.from(bucket).getPublicUrl(fullPath);
          if (!urlData?.publicUrl) continue;
          const isVideo = /\.(mp4|webm|mov)$/i.test(entry.name);
          const meta = (entry.metadata || {}) as { size?: number };
          const folderLabel =
            bucket !== configuredBucket
              ? prefix
                ? `${bucket}/${prefix}`
                : bucket
              : prefix || 'supabase-root';
          items.push({
            id: `sb-${crypto.createHash('md5').update(`${bucket}/${fullPath}`).digest('hex').slice(0, 10)}`,
            name: entry.name,
            url: urlData.publicUrl,
            folder: folderLabel,
            mediaType: isVideo ? 'video' : 'image',
            sizeBytes: typeof meta.size === 'number' ? meta.size : 0,
            uploadedAtIso: entry.created_at || entry.updated_at || new Date().toISOString(),
          });
        }
      } catch {
        // Non-fatal listing failure
      }
      return discoveredSubfolders;
    }

    async function scanBucket(bucket: string) {
      const level1Folders = await listBucketPrefix(bucket, '');
      const foldersToScan =
        level1Folders.length > 0
          ? level1Folders
          : !adminClient && bucket === configuredBucket
            ? ['clients', 'client-logos', 'brands', 'brand-logos', 'logos', 'news']
            : [];

      if (foldersToScan.length === 0) return;

      const level2Groups = await Promise.all(
        foldersToScan.map((folder) => listBucketPrefix(bucket, folder))
      );
      const level2Folders = level2Groups.flat().slice(0, 24);
      if (level2Folders.length > 0) {
        await Promise.all(level2Folders.map((sub) => listBucketPrefix(bucket, sub)));
      }
    }

    const result =
      (await withTimeout(
        Promise.all(Array.from(candidateBuckets).map((b) => scanBucket(b))).then(() => items),
        3500,
        items
      )) ?? items;

    cachedCloudMedia = result;
    cachedCloudMediaAtMs = Date.now();
    return result;
  })().finally(() => {
    activeMediaListPromise = null;
  });

  return activeMediaListPromise;
}

export async function deleteMediaFromSupabaseStorage(publicUrlOrPath: string): Promise<boolean> {
  const client = getSupabaseAdminWriterClient();
  if (!client) return false;

  let targetBucket = getResolvedSupabaseBucket();
  let storagePath = publicUrlOrPath;
  const marker = '/storage/v1/object/public/';
  const idx = publicUrlOrPath.indexOf(marker);
  if (idx >= 0) {
    const rest = publicUrlOrPath.slice(idx + marker.length);
    const slashIdx = rest.indexOf('/');
    if (slashIdx > 0) {
      targetBucket = decodeURIComponent(rest.slice(0, slashIdx));
      storagePath = decodeURIComponent(rest.slice(slashIdx + 1));
    }
  } else if (/^https?:\/\//i.test(publicUrlOrPath)) {
    return false;
  }

  try {
    const { error } = await client.storage.from(targetBucket).remove([storagePath]);
    if (!error) invalidateSupabaseMediaCache();
    return !error;
  } catch {
    return false;
  }
}


