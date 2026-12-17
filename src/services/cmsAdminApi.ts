import type {
  AuditLogEntry,
  BrandCategoryEntity,
  CmsBrandEntity,
  CmsNewsArticle,
  CmsPublicData,
  CmsUserAccount,
  EnquiryRecord,
  MediaLibraryItem,
  NewsCategoryEntity,
  PageSeoRecord,
  SiteSettings,
  FeedbackEntity,
} from '../types/cms';
import type { ClientEntity } from '../data/clients';

// Strictly in-memory session token (never persisted to localStorage/sessionStorage)
let inMemoryAdminToken: string | null = null;

export function setAdminBearerToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getAdminBearerToken(): string | null {
  return inMemoryAdminToken;
}

const UI_CACHE_KEY = '360_cms_ui_snapshot_v1';
const UI_CACHE_TTL_MS = 5 * 60 * 1000;

export interface CachedAdminUiSnapshot {
  user: CmsUserAccount;
  bootstrap: AdminBootstrapPayload | null;
  savedAtMs: number;
}

export function readCachedAdminSnapshot(): CachedAdminUiSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(UI_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAdminUiSnapshot;
    if (!parsed?.user || typeof parsed.savedAtMs !== 'number') return null;
    if (Date.now() - parsed.savedAtMs > UI_CACHE_TTL_MS) {
      window.sessionStorage.removeItem(UI_CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedAdminSnapshot(
  user: CmsUserAccount | null,
  bootstrap: AdminBootstrapPayload | null
): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      window.sessionStorage.removeItem(UI_CACHE_KEY);
      return;
    }
    const payload: CachedAdminUiSnapshot = {
      user,
      bootstrap,
      savedAtMs: Date.now(),
    };
    window.sessionStorage.setItem(UI_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

export function clearAdminUiSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(UI_CACHE_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

export interface AdminAuthStatus {
  setupRequired: boolean;
  envConfigured: boolean;
  rootEmailHint: string;
}

export interface AdminBootstrapPayload {
  cms: CmsPublicData;
  enquiries: EnquiryRecord[];
  media: MediaLibraryItem[];
  users: CmsUserAccount[];
  auditLogs?: AuditLogEntry[];
  storageMode: string;
  supabaseStatus?: {
    url: string;
    bucket: string;
    readConfigured: boolean;
    writeConfigured: boolean;
  };
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12_000);

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Server request timed out. Please retry.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401) {
    clearAdminUiSnapshot();
  }

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }

  return (await res.json()) as T;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  return adminFetch<AdminAuthStatus>('/api/admin/auth/status');
}

export async function setupRootAdminAccount(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: CmsUserAccount }> {
  const res = await adminFetch<{ token: string; user: CmsUserAccount }>('/api/admin/auth/setup', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAdminBearerToken(res.token);
  return res;
}

export async function loginAdminAccount(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: CmsUserAccount }> {
  const res = await adminFetch<{ token: string; user: CmsUserAccount }>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAdminBearerToken(res.token);
  return res;
}

export async function fetchAdminSessionUser(): Promise<CmsUserAccount | null> {
  try {
    const res = await adminFetch<{ user: CmsUserAccount }>('/api/admin/auth/me');
    return res.user ?? null;
  } catch {
    return null;
  }
}

export async function logoutAdminAccount(): Promise<void> {
  setAdminBearerToken(null);
  clearAdminUiSnapshot();
  try {
    await adminFetch('/api/admin/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout network error
  }
}

export async function fetchAdminBootstrap(forceRefresh = false): Promise<AdminBootstrapPayload> {
  const suffix = forceRefresh ? '?refresh=1' : '';
  return adminFetch<AdminBootstrapPayload>(`/api/admin/bootstrap${suffix}`);
}

export async function saveAdminSettings(settings: SiteSettings): Promise<SiteSettings> {
  const res = await adminFetch<{ settings: SiteSettings }>('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return res.settings;
}

export async function upsertBrandCategory(
  category: Partial<BrandCategoryEntity>
): Promise<BrandCategoryEntity> {
  const res = await adminFetch<{ category: BrandCategoryEntity }>('/api/admin/brand-categories', {
    method: 'POST',
    body: JSON.stringify(category),
  });
  return res.category;
}

export async function deleteBrandCategory(id: string): Promise<void> {
  await adminFetch(`/api/admin/brand-categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertBrand(brand: Partial<CmsBrandEntity>): Promise<CmsBrandEntity> {
  const res = await adminFetch<{ brand: CmsBrandEntity }>('/api/admin/brands', {
    method: 'POST',
    body: JSON.stringify(brand),
  });
  return res.brand;
}

export async function deleteBrand(id: string): Promise<void> {
  await adminFetch(`/api/admin/brands/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertNewsCategory(
  category: Partial<NewsCategoryEntity>
): Promise<NewsCategoryEntity> {
  const res = await adminFetch<{ category: NewsCategoryEntity }>('/api/admin/news-categories', {
    method: 'POST',
    body: JSON.stringify(category),
  });
  return res.category;
}

export async function deleteNewsCategory(id: string): Promise<void> {
  await adminFetch(`/api/admin/news-categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertNewsArticle(article: Partial<CmsNewsArticle>): Promise<CmsNewsArticle> {
  const res = await adminFetch<{ article: CmsNewsArticle }>('/api/admin/news', {
    method: 'POST',
    body: JSON.stringify(article),
  });
  return res.article;
}

export async function deleteNewsArticle(id: string): Promise<void> {
  await adminFetch(`/api/admin/news/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertClientPartner(client: Partial<ClientEntity>): Promise<ClientEntity> {
  const res = await adminFetch<{ client: ClientEntity }>('/api/admin/clients', {
    method: 'POST',
    body: JSON.stringify(client),
  });
  return res.client;
}

export async function deleteClientPartner(id: string): Promise<void> {
  await adminFetch(`/api/admin/clients/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertFeedbackItem(
  feedback: Partial<FeedbackEntity>
): Promise<FeedbackEntity> {
  const res = await adminFetch<{ feedback: FeedbackEntity }>('/api/admin/feedbacks', {
    method: 'POST',
    body: JSON.stringify(feedback),
  });
  return res.feedback;
}

export async function deleteFeedbackItem(id: string): Promise<void> {
  await adminFetch(`/api/admin/feedbacks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertPageSeoRoute(seo: Partial<PageSeoRecord>): Promise<PageSeoRecord> {
  const res = await adminFetch<{ seo: PageSeoRecord }>('/api/admin/seo', {
    method: 'POST',
    body: JSON.stringify(seo),
  });
  return res.seo;
}

export async function deletePageSeoRoute(id: string): Promise<void> {
  await adminFetch(`/api/admin/seo/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function updateEnquiryRecord(
  id: string,
  payload: { status?: EnquiryRecord['status']; notes?: string }
): Promise<EnquiryRecord> {
  const res = await adminFetch<{ enquiry: EnquiryRecord }>(
    `/api/admin/enquiries/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return res.enquiry;
}

export async function deleteEnquiryRecord(id: string): Promise<void> {
  await adminFetch(`/api/admin/enquiries/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function downloadEnquiriesExcelFile(): Promise<void> {
  const headers = new Headers();
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }
  const res = await fetch('/api/admin/enquiries/export', {
    headers,
    credentials: 'same-origin',
  });
  if (!res.ok) {
    throw new Error('Failed to generate Excel export.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `360-management-enquiries-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function uploadAdminMediaFile(
  file: File,
  folder = 'uploads'
): Promise<MediaLibraryItem> {
  const form = new FormData();
  form.append('folder', folder);
  form.append('file', file);
  const res = await adminFetch<{ item: MediaLibraryItem }>('/api/admin/media/upload', {
    method: 'POST',
    body: form,
  });
  return res.item;
}

export async function deleteAdminMediaItem(id: string): Promise<void> {
  await adminFetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createCmsUserAccount(payload: {
  fullName: string;
  email: string;
  password: string;
  role: CmsUserAccount['role'];
}): Promise<CmsUserAccount> {
  const res = await adminFetch<{ user: CmsUserAccount }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.user;
}

export async function updateCmsUserAccount(
  id: string,
  payload: {
    fullName?: string;
    role?: CmsUserAccount['role'];
    isActive?: boolean;
    password?: string;
  }
): Promise<CmsUserAccount> {
  const res = await adminFetch<{ user: CmsUserAccount }>(
    `/api/admin/users/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return res.user;
}

export async function deleteCmsUserAccount(id: string): Promise<void> {
  await adminFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function changeOwnAdminPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await adminFetch('/api/admin/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function bulkUpdateEnquiries(payload: {
  action: 'status' | 'delete';
  ids: string[];
  status?: EnquiryRecord['status'];
}): Promise<{ affected: number }> {
  return adminFetch<{ affected: number }>('/api/admin/enquiries/bulk', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function refreshAdminMediaList(): Promise<MediaLibraryItem[]> {
  const res = await adminFetch<{ media: MediaLibraryItem[] }>('/api/admin/media?refresh=1');
  return res.media;
}

export async function bulkDeleteMediaItems(ids: string[]): Promise<{ deletedCount: number }> {
  return adminFetch<{ deletedCount: number }>('/api/admin/media/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export async function downloadCmsBackupJson(): Promise<void> {
  const headers = new Headers({ 'X-Requested-With': 'XMLHttpRequest' });
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }
  const res = await fetch('/api/admin/backup/export', {
    headers,
    credentials: 'same-origin',
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Failed to download CMS backup.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `360-cms-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function importCmsBackupJson(
  payload: unknown
): Promise<{
  restored: boolean;
  counts: { brands: number; news: number; clients: number; feedbacks: number; pageSeo: number };
}> {
  return adminFetch('/api/admin/backup/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

