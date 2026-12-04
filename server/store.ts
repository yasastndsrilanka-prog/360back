import {
  DEFAULT_CMS_BASELINE_UPDATED_AT,
  buildDefaultPublicCmsData,
} from '../src/data/defaultCmsState';
import type { CmsPublicData, MediaLibraryItem } from '../src/types/cms';
import {
  getAllMediaLibraryItems,
  loadPersistedRuntimeState,
  savePersistedRuntimeState,
  type PersistedRuntimeState,
} from './cmsPersistence';
import {
  fetchAdminCmsFromSupabase,
  fetchPublicCmsFromBackendApi,
  fetchPublicCmsFromSupabase,
  getConfiguredCmsBackendOrigin,
  getServerSupabaseConfig,
  getSupabaseConnectionSummary,
  invalidateSupabaseMediaCache,
  listMediaFromSupabaseStorage,
} from './supabaseServer';

let lastRemoteRefreshMs = 0;
let activeRefreshPromise: Promise<CmsPublicData> | null = null;
let lastAdminRefreshMs = 0;
let activeAdminRefreshPromise: Promise<{ cms: CmsPublicData; cloudMedia: MediaLibraryItem[] }> | null =
  null;

const REMOTE_CACHE_TTL_MS = 30_000;

export function invalidateCmsReadCaches(includeMedia = false): void {
  lastRemoteRefreshMs = 0;
  lastAdminRefreshMs = 0;
  if (includeMedia) {
    invalidateSupabaseMediaCache();
  }
}

function normalizeMatchToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findMatchingLogoUrl(
  name: string,
  slug: string,
  candidates: MediaLibraryItem[],
  preferredFolderSubstrings: string[]
): string | undefined {
  const fullSlug = normalizeMatchToken(slug);
  const fullName = normalizeMatchToken(name);
  const primaryWord = normalizeMatchToken(name.split(/\s+/)[0] || slug.split('-')[0] || '');

  const orderedCandidates = [...candidates].sort((a, b) => {
    const aPref = preferredFolderSubstrings.some((f) => a.folder.toLowerCase().includes(f)) ? 0 : 1;
    const bPref = preferredFolderSubstrings.some((f) => b.folder.toLowerCase().includes(f)) ? 0 : 1;
    if (aPref !== bPref) return aPref - bPref;
    const aCloud = a.id.startsWith('sb-') ? 0 : 1;
    const bCloud = b.id.startsWith('sb-') ? 0 : 1;
    return aCloud - bCloud;
  });

  for (const item of orderedCandidates) {
    if (item.mediaType !== 'image') continue;
    const fileToken = normalizeMatchToken(item.name.replace(/\.[^.]+$/, ''));
    if (!fileToken) continue;
    if (
      (fullSlug.length >= 3 && fileToken.includes(fullSlug)) ||
      (fullName.length >= 3 && fileToken.includes(fullName)) ||
      (primaryWord.length >= 4 && fileToken.includes(primaryWord))
    ) {
      return item.url;
    }
  }
  return undefined;
}

export function attachMatchedStorageLogos(
  cms: CmsPublicData,
  mediaItems: MediaLibraryItem[]
): CmsPublicData {
  if (!mediaItems || mediaItems.length === 0) return cms;

  const clientPreferredFolders = ['client-logos', 'clients', 'logos'];
  const clientMedia = mediaItems.filter((m) =>
    m.id.startsWith('sb-') || clientPreferredFolders.some((f) => m.folder.toLowerCase().includes(f))
  );

  const hydratedClients = cms.clients.map((client) => {
    if (client.logoUrl && client.logoUrl.trim()) return client;
    const matched = findMatchingLogoUrl(client.name, client.slug, clientMedia, clientPreferredFolders);
    return matched ? { ...client, logoUrl: matched } : client;
  });

  const brandPreferredFolders = ['brand-logos', 'brand logos', 'brands', 'logos'];
  const brandMedia = mediaItems.filter((m) =>
    brandPreferredFolders.some((f) => m.folder.toLowerCase().includes(f))
  );

  const hydratedBrands = cms.brands.map((brand) => {
    let logoLightUrl = brand.logoLightUrl;
    let logoDarkUrl = brand.logoDarkUrl;
    if (!logoLightUrl || !logoDarkUrl) {
      const darkMatch =
        logoDarkUrl ||
        findMatchingLogoUrl(
          brand.name,
          brand.slug,
          brandMedia.filter((m) => /black|dark/i.test(m.name)),
          brandPreferredFolders
        );
      const lightMatch =
        logoLightUrl ||
        findMatchingLogoUrl(
          brand.name,
          brand.slug,
          brandMedia.filter((m) => /white|light/i.test(m.name)),
          brandPreferredFolders
        );
      const anyMatch =
        darkMatch ||
        lightMatch ||
        findMatchingLogoUrl(brand.name, brand.slug, brandMedia, brandPreferredFolders);
      logoDarkUrl = darkMatch || anyMatch;
      logoLightUrl = lightMatch || anyMatch;
    }
    return {
      ...brand,
      logoLightUrl,
      logoDarkUrl,
    };
  });

  return {
    ...cms,
    clients: hydratedClients,
    brands: hydratedBrands,
  };
}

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
        ? [...partial.brands]
            .map((brand) => {
              const fallback = fresh.brands.find(
                (d) => d.id === brand.id || d.slug === brand.slug
              );
              return {
                ...brand,
                logoLightUrl: brand.logoLightUrl || fallback?.logoLightUrl,
                logoDarkUrl: brand.logoDarkUrl || fallback?.logoDarkUrl,
                bannerImage: brand.bannerImage?.src
                  ? brand.bannerImage
                  : fallback?.bannerImage || brand.bannerImage,
              };
            })
            .sort((a, b) => a.displayOrder - b.displayOrder)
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
  mutator: (current: PersistedRuntimeState) => PersistedRuntimeState,
  options?: { bumpCmsTimestamp?: boolean }
): PersistedRuntimeState {
  const current = loadPersistedRuntimeState();
  const next = mutator(current);
  const saved = savePersistedRuntimeState(next, options);
  if (options?.bumpCmsTimestamp) {
    lastRemoteRefreshMs = 0;
    lastAdminRefreshMs = 0;
  }
  return saved;
}

/**
 * Refreshes public website content from Supabase or external backend safely on startup
 * or cache expiry, and connects matching Storage logos automatically.
 */
export async function ensurePublicCmsLoaded(forceRefresh = false): Promise<CmsPublicData> {
  const current = getPublicCmsPayload();
  const hasRemoteSource = Boolean(getServerSupabaseConfig() || getConfiguredCmsBackendOrigin());
  if (!hasRemoteSource) {
    const media = getAllMediaLibraryItems([]);
    return attachMatchedStorageLogos(current, media);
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
      const [fromSupabase, cloudMedia] = await Promise.all([
        fetchPublicCmsFromSupabase(),
        listMediaFromSupabaseStorage(),
      ]);
      const remoteData = fromSupabase ?? (await fetchPublicCmsFromBackendApi());
      const persisted = loadPersistedRuntimeState();
      const supaSummary = getSupabaseConnectionSummary();
      const isBaselineLocal =
        !persisted.cms.updatedAtIso ||
        persisted.cms.updatedAtIso === DEFAULT_CMS_BASELINE_UPDATED_AT;

      if (remoteData) {
        const remoteTime = Date.parse(remoteData.updatedAtIso || '') || 0;
        const localTime = Date.parse(persisted.cms.updatedAtIso || '') || 0;
        if (forceRefresh || supaSummary.writeConfigured || isBaselineLocal || remoteTime >= localTime) {
          const merged = attachMatchedStorageLogos(
            mergePublicCmsWithDefaults(remoteData),
            getAllMediaLibraryItems(cloudMedia)
          );
          savePersistedRuntimeState({
            ...persisted,
            cms: merged,
          });
        }
      } else if (cloudMedia.length > 0) {
        savePersistedRuntimeState({
          ...persisted,
          cms: attachMatchedStorageLogos(
            mergePublicCmsWithDefaults(persisted.cms),
            getAllMediaLibraryItems(cloudMedia)
          ),
        });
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

/**
 * Refreshes full admin CMS state (including inactive/unpublished items) from Supabase DB
 * and attaches any matching Storage bucket logos for clients & brands.
 */
export async function ensureAdminCmsLoaded(
  forceRefresh = false
): Promise<{ cms: CmsPublicData; cloudMedia: MediaLibraryItem[] }> {
  const supaSummary = getSupabaseConnectionSummary();
  const hasRemote = Boolean(getServerSupabaseConfig() || getConfiguredCmsBackendOrigin());
  if (!hasRemote) {
    const media = getAllMediaLibraryItems([]);
    return {
      cms: attachMatchedStorageLogos(getFullCmsState(), media),
      cloudMedia: [],
    };
  }

  const now = Date.now();
  if (
    !forceRefresh &&
    lastAdminRefreshMs > 0 &&
    now - lastAdminRefreshMs < REMOTE_CACHE_TTL_MS
  ) {
    const cloudMedia = await listMediaFromSupabaseStorage(false);
    return {
      cms: attachMatchedStorageLogos(getFullCmsState(), getAllMediaLibraryItems(cloudMedia)),
      cloudMedia,
    };
  }

  if (activeAdminRefreshPromise && !forceRefresh) {
    return activeAdminRefreshPromise;
  }

  activeAdminRefreshPromise = (async () => {
    try {
      const [fromSupabase, cloudMedia] = await Promise.all([
        fetchAdminCmsFromSupabase(),
        listMediaFromSupabaseStorage(forceRefresh),
      ]);
      const remoteData = fromSupabase ?? (await fetchPublicCmsFromBackendApi());
      const allMedia = getAllMediaLibraryItems(cloudMedia);
      const persisted = loadPersistedRuntimeState();
      const isBaselineLocal =
        !persisted.cms.updatedAtIso ||
        persisted.cms.updatedAtIso === DEFAULT_CMS_BASELINE_UPDATED_AT;

      if (remoteData) {
        const remoteTime = Date.parse(remoteData.updatedAtIso || '') || 0;
        const localTime = Date.parse(persisted.cms.updatedAtIso || '') || 0;
        if (forceRefresh || supaSummary.writeConfigured || isBaselineLocal || remoteTime >= localTime) {
          const merged = attachMatchedStorageLogos(
            mergePublicCmsWithDefaults(remoteData),
            allMedia
          );
          savePersistedRuntimeState({
            ...persisted,
            cms: merged,
          });
        }
      } else if (cloudMedia.length > 0) {
        savePersistedRuntimeState({
          ...persisted,
          cms: attachMatchedStorageLogos(mergePublicCmsWithDefaults(persisted.cms), allMedia),
        });
      }

      lastAdminRefreshMs = Date.now();
      return {
        cms: attachMatchedStorageLogos(getFullCmsState(), allMedia),
        cloudMedia,
      };
    } catch {
      const fallbackMedia = getAllMediaLibraryItems([]);
      return {
        cms: attachMatchedStorageLogos(getFullCmsState(), fallbackMedia),
        cloudMedia: [],
      };
    } finally {
      activeAdminRefreshPromise = null;
    }
  })();

  return activeAdminRefreshPromise;
}
