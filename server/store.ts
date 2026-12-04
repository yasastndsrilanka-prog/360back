import { buildDefaultPublicCmsData } from '../src/data/defaultCmsState';
import type { CmsPublicData } from '../src/types/cms';
import {
  loadPersistedRuntimeState,
  savePersistedRuntimeState,
  type PersistedRuntimeState,
} from './cmsPersistence';
import {
  fetchPublicCmsFromBackendApi,
  fetchPublicCmsFromSupabase,
  getConfiguredCmsBackendOrigin,
  getServerSupabaseConfig,
} from './supabaseServer';

let lastRemoteRefreshMs = 0;
let activeRefreshPromise: Promise<CmsPublicData> | null = null;

const REMOTE_CACHE_TTL_MS = 15_000;

export function mergePublicCmsWithDefaults(partial: Partial<CmsPublicData>): CmsPublicData {
  const fresh = buildDefaultPublicCmsData();
  return {
    settings: {
      ...fresh.settings,
      ...(partial.settings ?? {}),
      company: { ...fresh.settings.company, ...(partial.settings?.company ?? {}) },
      branding: { ...fresh.settings.branding, ...(partial.settings?.branding ?? {}) },
      seoIntegration: {
        ...fresh.settings.seoIntegration,
        ...(partial.settings?.seoIntegration ?? {}),
      },
      brandTabletShowcase: {
        ...fresh.settings.brandTabletShowcase,
        ...(partial.settings?.brandTabletShowcase ?? {}),
        ads: Array.isArray(partial.settings?.brandTabletShowcase?.ads)
          ? partial.settings.brandTabletShowcase.ads
          : fresh.settings.brandTabletShowcase.ads,
      },
      homeHero: { ...fresh.settings.homeHero, ...(partial.settings?.homeHero ?? {}) },
      watchStory: { ...fresh.settings.watchStory, ...(partial.settings?.watchStory ?? {}) },
      whoWeAre: { ...fresh.settings.whoWeAre, ...(partial.settings?.whoWeAre ?? {}) },
      ecosystemSection: {
        ...fresh.settings.ecosystemSection,
        ...(partial.settings?.ecosystemSection ?? {}),
      },
      whyChooseUs: { ...fresh.settings.whyChooseUs, ...(partial.settings?.whyChooseUs ?? {}) },
      workflowSection: {
        ...fresh.settings.workflowSection,
        ...(partial.settings?.workflowSection ?? {}),
      },
      clientsSection: {
        ...fresh.settings.clientsSection,
        ...(partial.settings?.clientsSection ?? {}),
      },
      feedbacksSection: {
        ...fresh.settings.feedbacksSection,
        ...(partial.settings?.feedbacksSection ?? {}),
      },
      enquiryForm: { ...fresh.settings.enquiryForm, ...(partial.settings?.enquiryForm ?? {}) },
      whatsapp: { ...fresh.settings.whatsapp, ...(partial.settings?.whatsapp ?? {}) },
      socials: Array.isArray(partial.settings?.socials)
        ? partial.settings.socials
        : fresh.settings.socials,
      pageHeroes: {
        news: { ...fresh.settings.pageHeroes.news, ...(partial.settings?.pageHeroes?.news ?? {}) },
        brands: {
          ...fresh.settings.pageHeroes.brands,
          ...(partial.settings?.pageHeroes?.brands ?? {}),
        },
        about: {
          ...fresh.settings.pageHeroes.about,
          ...(partial.settings?.pageHeroes?.about ?? {}),
        },
        contact: {
          ...fresh.settings.pageHeroes.contact,
          ...(partial.settings?.pageHeroes?.contact ?? {}),
        },
        clients: {
          ...fresh.settings.pageHeroes.clients,
          ...(partial.settings?.pageHeroes?.clients ?? {}),
        },
      },
      aboutPage: { ...fresh.settings.aboutPage, ...(partial.settings?.aboutPage ?? {}) },
    },
    brandCategories:
      Array.isArray(partial.brandCategories) && partial.brandCategories.length > 0
        ? [...partial.brandCategories].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.brandCategories,
    brands:
      Array.isArray(partial.brands) && partial.brands.length > 0
        ? [...partial.brands].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.brands,
    newsCategories:
      Array.isArray(partial.newsCategories) && partial.newsCategories.length > 0
        ? [...partial.newsCategories].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.newsCategories,
    news:
      Array.isArray(partial.news) && partial.news.length > 0
        ? [...partial.news]
            .map((item) => {
              const fallback = fresh.news.find((d) => d.id === item.id || d.slug === item.slug);
              const normalizedBrandIds =
                Array.isArray(item.brandIds) && item.brandIds.length > 0
                  ? item.brandIds
                  : fallback?.brandIds ?? [item.brandId];
              const normalizedCategories =
                Array.isArray(item.categories) && item.categories.length > 0
                  ? item.categories
                  : [item.category];
              const mergedGallery =
                Array.isArray(item.gallery) && item.gallery.length > 1
                  ? item.gallery
                  : fallback
                    ? Array.isArray(item.gallery) && item.gallery.length > 0
                      ? [
                          ...item.gallery,
                          ...fallback.gallery.filter(
                            (fg) => !item.gallery.some((ig) => ig.src === fg.src)
                          ),
                        ]
                      : fallback.gallery
                    : item.gallery || [];
              return {
                ...item,
                brandIds: normalizedBrandIds,
                categories: normalizedCategories,
                gallery: mergedGallery,
              };
            })
            .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
        : fresh.news,
    clients:
      Array.isArray(partial.clients) && partial.clients.length > 0
        ? [...partial.clients].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.clients,
    feedbacks:
      Array.isArray(partial.feedbacks) && partial.feedbacks.length > 0
        ? [...partial.feedbacks].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.feedbacks,
    pageSeo:
      Array.isArray(partial.pageSeo) && partial.pageSeo.length > 0
        ? partial.pageSeo
        : fresh.pageSeo,
    updatedAtIso: partial.updatedAtIso || fresh.updatedAtIso,
  };
}

export function getFullCmsState(): CmsPublicData {
  const persisted = loadPersistedRuntimeState();
  return mergePublicCmsWithDefaults(persisted.cms);
}

export function getPublicCmsPayload(): CmsPublicData {
  const full = getFullCmsState();
  return {
    ...full,
    brands: full.brands.filter((b) => b.isActive !== false),
    news: full.news.filter((n) => n.isPublished !== false),
    clients: full.clients.filter((c) => c.isActive !== false),
    feedbacks: full.feedbacks.filter((f) => f.isActive !== false),
  };
}

export function updatePersistedCmsState(
  mutator: (current: PersistedRuntimeState) => PersistedRuntimeState
): PersistedRuntimeState {
  const current = loadPersistedRuntimeState();
  const next = mutator(current);
  return savePersistedRuntimeState(next);
}

/**
 * Refreshes public website content from Supabase or external backend only when no local
 * CMS runtime edits have been written, OR merges safely on startup.
 */
export async function ensurePublicCmsLoaded(forceRefresh = false): Promise<CmsPublicData> {
  const current = getPublicCmsPayload();
  const hasRemoteSource = Boolean(getServerSupabaseConfig() || getConfiguredCmsBackendOrigin());
  if (!hasRemoteSource) {
    return current;
  }

  const now = Date.now();
  if (!forceRefresh && lastRemoteRefreshMs > 0 && now - lastRemoteRefreshMs < REMOTE_CACHE_TTL_MS) {
    return current;
  }

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const fromSupabase = await fetchPublicCmsFromSupabase();
      const remoteData = fromSupabase ?? (await fetchPublicCmsFromBackendApi());
      if (remoteData) {
        const persisted = loadPersistedRuntimeState();
        const remoteTime = Date.parse(remoteData.updatedAtIso || '') || 0;
        const localTime = Date.parse(persisted.cms.updatedAtIso || '') || 0;
        if (remoteTime > localTime || persisted.cms.updatedAtIso === buildDefaultPublicCmsData().updatedAtIso) {
          savePersistedRuntimeState({
            ...persisted,
            cms: mergePublicCmsWithDefaults(remoteData),
          });
        }
      }
      lastRemoteRefreshMs = Date.now();
      return getPublicCmsPayload();
    } catch {
      return current;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}
