import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import {
  ensureAdminCmsLoaded,
  ensurePublicCmsLoaded,
  getFullCmsState,
  getPublicCmsPayload,
  invalidateCmsReadCaches,
  mergePublicCmsWithDefaults,
  updatePersistedCmsState,
} from './store';
import {
  appendAuditLogEntry,
  claimRootAdminPassword,
  deleteUploadedMediaLocally,
  getAllMediaLibraryItems,
  getResolvedUploadsDirectories,
  isProjectUploadsWritable,
  loadPersistedRuntimeState,
  recordMediaLibraryItem,
  savePersistedRuntimeState,
  saveUploadedFileLocally,
} from './cmsPersistence';
import {
  clearAdminSessionCookie,
  getEnvAdminConfig,
  hashPassword,
  requireAdminAuth,
  setAdminSessionCookie,
  signAdminToken,
  verifyConstantTimeString,
  verifyPasswordHash,
  type AuthenticatedAdminRequest,
} from './adminAuth';
import { generateEnquiriesExcelBuffer } from './excelExport';
import {
  deleteBrandCategoryFromSupabase,
  deleteBrandFromSupabase,
  deleteClientFromSupabase,
  deleteEnquiryFromSupabase,
  deleteFeedbackFromSupabase,
  deleteMediaFromSupabaseStorage,
  deleteNewsCategoryFromSupabase,
  deleteNewsFromSupabase,
  deleteSeoFromSupabase,
  fetchAdminAuthBackupFromSupabase,
  fetchEnquiriesFromSupabase,
  forwardPublicEnquiryToBackendApi,
  getSupabaseConnectionSummary,
  insertPublicEnquiryToSupabase,
  listMediaFromSupabaseStorage,
  syncAdminAuthBackupToSupabase,
  syncBrandCategoryToSupabase,
  syncBrandToSupabase,
  syncClientToSupabase,
  syncFeedbackToSupabase,
  syncNewsCategoryToSupabase,
  syncNewsToSupabase,
  syncSeoToSupabase,
  syncSettingsToSupabase,
  updateEnquiryInSupabase,
  uploadMediaToSupabaseStorage,
} from './supabaseServer';
import { normalizeRoutePath, sanitizeSafeUrl, sanitizeSlug } from '../src/utils/cmsHelpers';
import { validateBackupPayload } from '../src/utils/cmsAnalytics';
import type {
  AuditLogEntry,
  BrandCategoryEntity,
  CmsBrandEntity,
  CmsNewsArticle,
  CmsUserAccount,
  EnquiryRecord,
  FeedbackEntity,
  NewsCategoryEntity,
  PageSeoRecord,
  SiteSettings,
} from '../src/types/cms';
import type { ClientEntity } from '../src/data/clients';

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// In-memory rate limit bucket for public enquiry submissions (12 requests / minute per IP)
const enquiryRateBucket = new Map<string, { count: number; resetAt: number }>();

function checkEnquiryRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = enquiryRateBucket.get(ip);
  if (!entry || entry.resetAt < now) {
    enquiryRateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

// In-memory login rate limiter (15 attempts / 10 minutes per IP)
const loginRateBucket = new Map<string, { count: number; resetAt: number }>();

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginRateBucket.get(ip);
  if (!entry || entry.resetAt < now) {
    loginRateBucket.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (entry.count >= 15) return false;
  entry.count += 1;
  return true;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ALLOWED_MEDIA_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max for photo/video showcase uploads
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MEDIA_MIMES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload PNG, JPG, WEBP, SVG, GIF, MP4, WEBM, or MOV.'));
    }
  },
});

function sanitizeUserAccount(user: CmsUserAccount): CmsUserAccount {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    isRootAdmin: user.isRootAdmin,
    createdAtIso: user.createdAtIso,
  };
}

let authBackupHydrated = false;
let activeAuthHydration: Promise<void> | null = null;
async function ensureAuthBackupHydrated(): Promise<void> {
  if (authBackupHydrated) return;
  if (activeAuthHydration) return activeAuthHydration;

  activeAuthHydration = (async () => {
    try {
      const state = loadPersistedRuntimeState();
      if (state.rootAdminHash && state.users.length > 0) {
        authBackupHydrated = true;
        return;
      }

      const remoteAuth = await fetchAdminAuthBackupFromSupabase();
      authBackupHydrated = true;
      if (!remoteAuth) return;

      const nextRoot = state.rootAdminHash || remoteAuth.rootAdminHash;
      const nextUsers =
        state.users.length > 0
          ? state.users
          : Array.isArray(remoteAuth.users)
            ? remoteAuth.users
            : [];
      if (nextRoot !== state.rootAdminHash || nextUsers.length !== state.users.length) {
        savePersistedRuntimeState({
          ...state,
          rootAdminHash: nextRoot,
          users: nextUsers,
        });
      }
    } finally {
      activeAuthHydration = null;
    }
  })();

  return activeAuthHydration;
}

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');

  const allowedOrigins = new Set(
    String(
      process.env.CMS_ALLOWED_ORIGINS ||
        process.env.CMS_PUBLIC_SITE_URL ||
        'https://360management.lk'
    )
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );

  app.use((req, res, next) => {
    const reqOrigin = String(req.headers.origin || '').replace(/\/+$/, '');
    if (reqOrigin && allowedOrigins.has(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: '6mb' }));

  // CSRF safeguard for state-changing admin routes when authenticated via cookie
  app.use('/api/admin', (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      next();
      return;
    }
    const authHeader = String(req.headers.authorization || '');
    const xRequestedWith = String(req.headers['x-requested-with'] || '');
    if (authHeader.startsWith('Bearer ') || xRequestedWith === 'XMLHttpRequest') {
      next();
      return;
    }
    const origin = String(req.headers.origin || '').replace(/\/+$/, '');
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    if (origin && host) {
      try {
        const parsedOrigin = new URL(origin);
        if (parsedOrigin.host === host || allowedOrigins.has(origin)) {
          next();
          return;
        }
      } catch {
        // Fall through to reject
      }
    }
    res.status(403).json({ error: 'Cross-site state-changing request blocked.' });
  });

  function logAdminAction(
    req: AuthenticatedAdminRequest,
    module: AuditLogEntry['module'],
    action: AuditLogEntry['action'],
    summary: string
  ): void {
    const actor = req.adminUser;
    if (!actor) return;
    appendAuditLogEntry({
      actorEmail: actor.email,
      actorName: actor.fullName,
      actorRole: actor.role,
      module,
      action,
      summary: summary.slice(0, 180),
    });
  }

  /* ------------------------------------------------------------------------ */
  /* PUBLIC READ-ONLY, SITEMAP, ROBOTS & ENQUIRY ROUTES                       */
  /* ------------------------------------------------------------------------ */

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: '360-management-web' });
  });

  app.get('/api/uploads/:folder/:fileName', (req, res) => {
    const safeFolder = String(req.params.folder || '').replace(/[^a-z0-9-]/gi, '');
    const safeFile = path.basename(String(req.params.fileName || ''));
    if (!safeFolder || !safeFile) {
      res.status(404).end();
      return;
    }
    for (const baseDir of getResolvedUploadsDirectories()) {
      const candidate = path.resolve(baseDir, safeFolder, safeFile);
      if (candidate.startsWith(baseDir + path.sep) && fs.existsSync(candidate)) {
        res.sendFile(candidate);
        return;
      }
    }
    res.status(404).json({ error: 'Uploaded file not found.' });
  });

  app.get('/api/cms/bootstrap', async (_req, res) => {
    await ensurePublicCmsLoaded();
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPublicCmsPayload());
  });

  app.post('/api/enquiries', async (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkEnquiryRateLimit(ip)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = String(body.fullName || '').trim().slice(0, 120);
    const companyName = String(body.companyName || '').trim().slice(0, 140);
    const corporateEmail = String(body.corporateEmail || '').trim().toLowerCase().slice(0, 160);
    const phoneNumber = String(body.phoneNumber || '').trim().slice(0, 30);
    const interestedService = String(body.interestedService || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 2000);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (companyName.length < 2) {
      res.status(400).json({ error: 'Please enter your company or organization name.' });
      return;
    }
    if (!EMAIL_REGEX.test(corporateEmail)) {
      res.status(400).json({ error: 'Please enter a valid corporate email address.' });
      return;
    }
    if (!interestedService) {
      res.status(400).json({ error: 'Please select a requirement option.' });
      return;
    }
    if (message.length < 10) {
      res.status(400).json({ error: 'Please describe your requirement (at least 10 characters).' });
      return;
    }

    const nowIso = new Date().toISOString();
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const referenceId = `ENQ-${Date.now().toString(36).toUpperCase()}-${randomSuffix}`;
    const id = crypto.randomUUID();

    const record: EnquiryRecord = {
      id,
      referenceId,
      fullName,
      companyName,
      corporateEmail,
      phoneNumber,
      interestedService,
      message,
      status: 'new',
      notes: '',
      source: '360-management-web',
      submittedAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    // Always store locally in runtime CMS enquiries inbox immediately
    updatePersistedCmsState((curr) => ({
      ...curr,
      enquiries: [record, ...curr.enquiries],
    }));

    const insertedSupabase = await insertPublicEnquiryToSupabase({
      id,
      referenceId,
      fullName,
      companyName,
      corporateEmail,
      phoneNumber,
      interestedService,
      message,
      source: '360-management-web',
      submittedAtIso: nowIso,
    });

    if (!insertedSupabase) {
      await forwardPublicEnquiryToBackendApi({
        fullName,
        companyName,
        corporateEmail,
        phoneNumber,
        interestedService,
        message,
      });
    }

    res.status(201).json({
      success: true,
      id,
      referenceId,
      submittedAtIso: nowIso,
      storageMode: 'backend',
    });
  });

  app.get(['/robots.txt', '/api/robots.txt'], async (_req, res) => {
    await ensurePublicCmsLoaded();
    const cms = getPublicCmsPayload();
    const origin = (cms.settings.company.siteOrigin || 'https://360management.lk').replace(
      /\/+$/,
      ''
    );
    const extra = (cms.settings.seoIntegration?.robotsTxtExtra || '').trim();
    const lines = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/admin',
      `Sitemap: ${origin}/sitemap.xml`,
    ];
    if (extra) {
      lines.push('', extra);
    }
    res.removeHeader('X-Robots-Tag');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(lines.join('\n') + '\n');
  });

  // Enhanced XML Sitemap with lastmod + image tags reflecting every active brand, published news article, and custom SEO route
  app.get(['/sitemap.xml', '/api/sitemap.xml'], async (_req, res) => {
    await ensurePublicCmsLoaded();
    const cms = getPublicCmsPayload();
    const origin = (cms.settings.company.siteOrigin || 'https://360management.lk').replace(
      /\/+$/,
      ''
    );
    const todayDate = (cms.updatedAtIso || new Date().toISOString()).slice(0, 10);

    const resolveFullMedia = (url?: string): string | undefined => {
      if (!url) return undefined;
      if (/^https?:\/\//i.test(url)) return url;
      return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
    };

    const urlEntries = new Map<
      string,
      { priority: string; changefreq: string; lastmod: string; image?: string; imageTitle?: string }
    >();

    const baseRoutes = [
      {
        path: '/',
        priority: '1.0',
        changefreq: 'weekly',
        image: resolveFullMedia(cms.settings.homeHero.heroImageUrl),
        imageTitle: cms.settings.company.name,
      },
      {
        path: '/news',
        priority: '0.9',
        changefreq: 'daily',
        image: resolveFullMedia(cms.settings.pageHeroes.news.bannerImageUrl),
        imageTitle: cms.settings.pageHeroes.news.title,
      },
      {
        path: '/brands',
        priority: '0.9',
        changefreq: 'weekly',
        image: resolveFullMedia(cms.settings.pageHeroes.brands.bannerImageUrl),
        imageTitle: cms.settings.pageHeroes.brands.title,
      },
      {
        path: '/about',
        priority: '0.8',
        changefreq: 'monthly',
        image: resolveFullMedia(cms.settings.pageHeroes.about.bannerImageUrl),
        imageTitle: cms.settings.pageHeroes.about.title,
      },
      {
        path: '/contact',
        priority: '0.8',
        changefreq: 'monthly',
        image: resolveFullMedia(cms.settings.pageHeroes.contact.bannerImageUrl),
        imageTitle: cms.settings.pageHeroes.contact.title,
      },
      {
        path: '/clients',
        priority: '0.7',
        changefreq: 'monthly',
        image: resolveFullMedia(cms.settings.pageHeroes.clients.bannerImageUrl),
        imageTitle: cms.settings.pageHeroes.clients.title,
      },
    ];

    for (const r of baseRoutes) {
      const seoMatch = cms.pageSeo.find((p) => normalizeRoutePath(p.routePath) === r.path);
      if (seoMatch?.robots?.toLowerCase().includes('noindex')) continue;
      urlEntries.set(r.path, {
        priority: r.priority,
        changefreq: r.changefreq,
        lastmod: todayDate,
        image: resolveFullMedia(seoMatch?.ogImageUrl) || r.image,
        imageTitle: seoMatch?.metaTitle || r.imageTitle,
      });
    }

    for (const seo of cms.pageSeo) {
      if (seo.robots?.toLowerCase().includes('noindex')) continue;
      const pathStr = normalizeRoutePath(seo.canonicalPath || seo.routePath);
      if (!pathStr || urlEntries.has(pathStr)) continue;
      urlEntries.set(pathStr, {
        priority: '0.7',
        changefreq: 'monthly',
        lastmod: todayDate,
        image: resolveFullMedia(seo.ogImageUrl),
        imageTitle: seo.metaTitle || seo.pageLabel,
      });
    }

    for (const brand of cms.brands) {
      if (brand.seo?.robots?.toLowerCase().includes('noindex')) continue;
      const pathStr = normalizeRoutePath(brand.seo?.canonicalPath || `/brands/${brand.slug}`);
      urlEntries.set(pathStr, {
        priority: '0.85',
        changefreq: 'monthly',
        lastmod: todayDate,
        image: resolveFullMedia(brand.seo?.ogImageUrl || brand.bannerImage?.src),
        imageTitle: brand.name,
      });
    }

    for (const article of cms.news) {
      if (article.seo?.robots?.toLowerCase().includes('noindex')) continue;
      const pathStr = normalizeRoutePath(article.seo?.canonicalPath || `/news/${article.slug}`);
      urlEntries.set(pathStr, {
        priority: '0.8',
        changefreq: 'monthly',
        lastmod: (article.publishedAt || todayDate).slice(0, 10),
        image: resolveFullMedia(article.seo?.ogImageUrl || article.coverImage?.src),
        imageTitle: article.title,
      });
    }

    const xmlRows = Array.from(urlEntries.entries())
      .map(([routePath, cfg]) => {
        const imageBlock = cfg.image
          ? `\n    <image:image>\n      <image:loc>${escapeXmlAttr(cfg.image)}</image:loc>${
              cfg.imageTitle ? `\n      <image:title>${escapeXmlAttr(cfg.imageTitle)}</image:title>` : ''
            }\n    </image:image>`
          : '';
        return `  <url>
    <loc>${escapeXmlAttr(`${origin}${routePath}`)}</loc>
    <lastmod>${escapeXmlAttr(cfg.lastmod)}</lastmod>
    <changefreq>${cfg.changefreq}</changefreq>
    <priority>${cfg.priority}</priority>${imageBlock}
  </url>`;
      })
      .join('\n');

    res.removeHeader('X-Robots-Tag');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${xmlRows}
</urlset>`);
  });

  /* ------------------------------------------------------------------------ */
  /* CMS ADMIN AUTHENTICATION                                                 */
  /* ------------------------------------------------------------------------ */

  app.get('/api/admin/auth/status', async (_req, res) => {
    await ensureAuthBackupHydrated();
    const envCfg = getEnvAdminConfig();
    const state = loadPersistedRuntimeState();
    const setupRequired = !envCfg && !state.rootAdminHash;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      setupRequired,
      envConfigured: Boolean(envCfg),
      rootEmailHint: envCfg?.email || state.rootAdminHash?.email || 'admin@360management.lk',
    });
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    await ensureAuthBackupHydrated();
    const envCfg = getEnvAdminConfig();
    const state = loadPersistedRuntimeState();
    if (envCfg || state.rootAdminHash) {
      res.status(409).json({
        error: 'Root administrator account is already configured. Please sign in.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = String(body.fullName || 'Primary Super Administrator').trim().slice(0, 80);
    const email = String(body.email || 'admin@360management.lk').trim().toLowerCase().slice(0, 140);
    const password = String(body.password || '');

    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const admin = claimRootAdminPassword({ email, fullName, password });
    const updatedState = loadPersistedRuntimeState();
    await syncAdminAuthBackupToSupabase({
      rootAdminHash: updatedState.rootAdminHash,
      users: updatedState.users,
    });
    const token = signAdminToken({
      sub: admin.id,
      email: admin.email,
      fullName: admin.fullName,
      role: admin.role,
      isRootAdmin: true,
    });

    setAdminSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: sanitizeUserAccount(admin),
    });
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    await ensureAuthBackupHydrated();

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }

    const envCfg = getEnvAdminConfig();
    const state = loadPersistedRuntimeState();

    // 1. Check .env configured root administrator
    if (
      envCfg &&
      email === envCfg.email &&
      verifyConstantTimeString(password, envCfg.password)
    ) {
      const user: CmsUserAccount = {
        id: 'root-admin',
        fullName: 'Primary Super Administrator',
        email: envCfg.email,
        role: 'super_admin',
        isActive: true,
        isRootAdmin: true,
        createdAtIso: '2026-01-01T00:00:00.000Z',
      };
      const token = signAdminToken({
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isRootAdmin: true,
      });
      setAdminSessionCookie(req, res, token);
      res.json({ token, user });
      return;
    }

    // 2. Check claimed first-run root administrator hash
    if (
      state.rootAdminHash &&
      email === state.rootAdminHash.email &&
      verifyPasswordHash(password, state.rootAdminHash.passwordHash)
    ) {
      const user: CmsUserAccount = {
        id: 'root-admin',
        fullName: state.rootAdminHash.fullName,
        email: state.rootAdminHash.email,
        role: 'super_admin',
        isActive: true,
        isRootAdmin: true,
        createdAtIso: state.rootAdminHash.claimedAtIso,
      };
      const token = signAdminToken({
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isRootAdmin: true,
      });
      setAdminSessionCookie(req, res, token);
      res.json({ token, user });
      return;
    }

    // 3. Check CMS user accounts created inside /admin/users
    const matchedUser = state.users.find((u) => u.email.toLowerCase() === email);
    if (matchedUser && verifyPasswordHash(password, matchedUser.passwordHash)) {
      if (!matchedUser.isActive) {
        res.status(403).json({ error: 'This CMS account has been deactivated.' });
        return;
      }
      const token = signAdminToken({
        sub: matchedUser.id,
        email: matchedUser.email,
        fullName: matchedUser.fullName,
        role: matchedUser.role,
        isRootAdmin: matchedUser.isRootAdmin,
      });
      setAdminSessionCookie(req, res, token);
      res.json({ token, user: sanitizeUserAccount(matchedUser) });
      return;
    }

    res.status(401).json({ error: 'Invalid email or password.' });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/admin/auth/me', requireAdminAuth(), (req: AuthenticatedAdminRequest, res) => {
    const u = req.adminUser!;
    res.json({
      user: {
        id: u.sub,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        isRootAdmin: Boolean(u.isRootAdmin),
        isActive: true,
        createdAtIso: new Date().toISOString(),
      },
    });
  });

  app.post(
    '/api/admin/auth/change-password',
    requireAdminAuth(),
    async (req: AuthenticatedAdminRequest, res) => {
      await ensureAuthBackupHydrated();
      const actor = req.adminUser!;
      const body = (req.body ?? {}) as { currentPassword?: string; newPassword?: string };
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');

      if (!currentPassword || newPassword.length < 8) {
        res.status(400).json({
          error: 'Current password is required and new password must be at least 8 characters.',
        });
        return;
      }

      const envCfg = getEnvAdminConfig();
      const state = loadPersistedRuntimeState();

      if (actor.sub === 'root-admin') {
        if (envCfg && !state.rootAdminHash) {
          res.status(400).json({
            error:
              'Root administrator password is managed via server environment variable (CMS_ADMIN_PASSWORD).',
          });
          return;
        }
        if (
          !state.rootAdminHash ||
          !verifyPasswordHash(currentPassword, state.rootAdminHash.passwordHash)
        ) {
          res.status(401).json({ error: 'Current password is incorrect.' });
          return;
        }
        const nextState = updatePersistedCmsState((curr) => ({
          ...curr,
          rootAdminHash: curr.rootAdminHash
            ? { ...curr.rootAdminHash, passwordHash: hashPassword(newPassword) }
            : curr.rootAdminHash,
        }));
        await syncAdminAuthBackupToSupabase({
          rootAdminHash: nextState.rootAdminHash,
          users: nextState.users,
        });
        logAdminAction(req, 'auth', 'password', 'Updated Root Administrator password');
        res.json({ ok: true });
        return;
      }

      const targetUser = state.users.find((u) => u.id === actor.sub);
      if (!targetUser || !verifyPasswordHash(currentPassword, targetUser.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      const nextState = updatePersistedCmsState((curr) => ({
        ...curr,
        users: curr.users.map((u) =>
          u.id === actor.sub ? { ...u, passwordHash: hashPassword(newPassword) } : u
        ),
      }));
      await syncAdminAuthBackupToSupabase({
        rootAdminHash: nextState.rootAdminHash,
        users: nextState.users,
      });
      logAdminAction(req, 'auth', 'password', `Updated own password (${actor.email})`);
      res.json({ ok: true });
    }
  );

  /* ------------------------------------------------------------------------ */
  /* PROTECTED CMS ADMIN PORTAL ROUTES                                        */
  /* ------------------------------------------------------------------------ */

  app.get('/api/admin/bootstrap', requireAdminAuth(), async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const [, { cms: fullCms, cloudMedia }, supabaseEnquiries] = await Promise.all([
      ensureAuthBackupHydrated(),
      ensureAdminCmsLoaded(forceRefresh),
      fetchEnquiriesFromSupabase(),
    ]);
    const state = loadPersistedRuntimeState();

    let mergedEnquiries = state.enquiries;
    if (supabaseEnquiries && supabaseEnquiries.length > 0) {
      const seenIds = new Set(supabaseEnquiries.map((e) => e.id));
      mergedEnquiries = [
        ...supabaseEnquiries,
        ...state.enquiries.filter((e) => !seenIds.has(e.id)),
      ].sort((a, b) => b.submittedAtIso.localeCompare(a.submittedAtIso));
    }

    const envCfg = getEnvAdminConfig();
    const rootAdminEntry: CmsUserAccount = {
      id: 'root-admin',
      fullName: state.rootAdminHash?.fullName || 'Primary Super Administrator',
      email: envCfg?.email || state.rootAdminHash?.email || 'admin@360management.lk',
      role: 'super_admin',
      isActive: true,
      isRootAdmin: true,
      createdAtIso: state.rootAdminHash?.claimedAtIso || '2026-01-01T00:00:00.000Z',
    };

    const supabaseStatus = getSupabaseConnectionSummary();
    const storageMode = supabaseStatus.writeConfigured
      ? 'supabase-cloud'
      : isProjectUploadsWritable()
        ? 'local-disk'
        : 'ephemeral-tmp';

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      cms: fullCms,
      enquiries: mergedEnquiries,
      media: getAllMediaLibraryItems(cloudMedia),
      users: [rootAdminEntry, ...state.users.map(sanitizeUserAccount)],
      auditLogs: (state.auditLogs ?? []).slice(0, 80),
      storageMode,
      supabaseStatus,
    });
  });

  app.put(
    '/api/admin/settings',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const incoming = (req.body ?? {}) as Partial<SiteSettings>;
      let updatedSettings!: SiteSettings;
      updatePersistedCmsState(
        (curr) => {
          const merged = getFullCmsState().settings;
          updatedSettings = {
            ...merged,
            ...incoming,
            company: { ...merged.company, ...(incoming.company ?? {}) },
            branding: { ...merged.branding, ...(incoming.branding ?? {}) },
            seoIntegration: {
              ...merged.seoIntegration,
              ...(incoming.seoIntegration ?? {}),
            },
            brandTabletShowcase: {
              ...merged.brandTabletShowcase,
              ...(incoming.brandTabletShowcase ?? {}),
              ads: Array.isArray(incoming.brandTabletShowcase?.ads)
                ? incoming.brandTabletShowcase.ads
                : merged.brandTabletShowcase.ads,
            },
            homeHero: { ...merged.homeHero, ...(incoming.homeHero ?? {}) },
            watchStory: { ...merged.watchStory, ...(incoming.watchStory ?? {}) },
            whoWeAre: { ...merged.whoWeAre, ...(incoming.whoWeAre ?? {}) },
            ecosystemSection: {
              ...merged.ecosystemSection,
              ...(incoming.ecosystemSection ?? {}),
            },
            whyChooseUs: { ...merged.whyChooseUs, ...(incoming.whyChooseUs ?? {}) },
            workflowSection: { ...merged.workflowSection, ...(incoming.workflowSection ?? {}) },
            clientsSection: { ...merged.clientsSection, ...(incoming.clientsSection ?? {}) },
            feedbacksSection: { ...merged.feedbacksSection, ...(incoming.feedbacksSection ?? {}) },
            enquiryForm: { ...merged.enquiryForm, ...(incoming.enquiryForm ?? {}) },
            whatsapp: { ...merged.whatsapp, ...(incoming.whatsapp ?? {}) },
            socials: Array.isArray(incoming.socials) ? incoming.socials : merged.socials,
            pageHeroes: {
              news: { ...merged.pageHeroes.news, ...(incoming.pageHeroes?.news ?? {}) },
              brands: { ...merged.pageHeroes.brands, ...(incoming.pageHeroes?.brands ?? {}) },
              about: { ...merged.pageHeroes.about, ...(incoming.pageHeroes?.about ?? {}) },
              contact: { ...merged.pageHeroes.contact, ...(incoming.pageHeroes?.contact ?? {}) },
              clients: { ...merged.pageHeroes.clients, ...(incoming.pageHeroes?.clients ?? {}) },
            },
            aboutPage: { ...merged.aboutPage, ...(incoming.aboutPage ?? {}) },
          };
          return {
            ...curr,
            cms: {
              ...curr.cms,
              settings: updatedSettings,
            },
          };
        },
        { bumpCmsTimestamp: true }
      );

      await syncSettingsToSupabase(updatedSettings);
      logAdminAction(req as AuthenticatedAdminRequest, 'settings', 'update', 'Updated site settings & page content');
      res.json({ settings: updatedSettings });
    }
  );

  /* -------------------------- BRAND CATEGORIES ---------------------------- */

  app.post(
    '/api/admin/brand-categories',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const body = (req.body ?? {}) as Partial<BrandCategoryEntity>;
      const label = String(body.label || '').trim().slice(0, 60);
      if (!label) {
        res.status(400).json({ error: 'Category label is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || label, 'category');
      const category: BrandCategoryEntity = {
        id: body.id || slug,
        slug,
        label,
        displayOrder:
          typeof body.displayOrder === 'number'
            ? body.displayOrder
            : getFullCmsState().brandCategories.length + 1,
      };

      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            brandCategories: [
              ...curr.cms.brandCategories.filter((c) => c.id !== category.id),
              category,
            ].sort((a, b) => a.displayOrder - b.displayOrder),
          },
        }),
        { bumpCmsTimestamp: true }
      );

      await syncBrandCategoryToSupabase(category);
      res.status(201).json({ category });
    }
  );

  app.delete(
    '/api/admin/brand-categories/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            brandCategories: curr.cms.brandCategories.filter((c) => c.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteBrandCategoryFromSupabase(id);
      res.json({ deleted: true });
    }
  );

  /* -------------------------------- BRANDS -------------------------------- */

  app.post('/api/admin/brands', requireAdminAuth(['super_admin', 'editor']), async (req, res) => {
    const body = (req.body ?? {}) as Partial<CmsBrandEntity>;
    const name = String(body.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Brand name is required.' });
      return;
    }

    const slug = sanitizeSlug(body.slug || name, 'brand');
    const id = body.id || slug;
    const saved: CmsBrandEntity = {
      id,
      slug,
      name,
      cardTitle: String(body.cardTitle || name.toUpperCase()),
      cardSubtitle: String(body.cardSubtitle || body.shortCategory || 'Business Solutions'),
      shortCategory: String(body.shortCategory || body.cardSubtitle || 'Specialized Solutions'),
      brandGroup:
        body.brandGroup === 'creative'
          ? 'creative'
          : body.brandGroup === 'corporate'
            ? 'corporate'
            : 'other',
      categoryId: String(body.categoryId || body.brandGroup || 'corporate'),
      tagline: String(body.tagline || ''),
      summary: String(body.summary || ''),
      overview: String(body.overview || body.summary || ''),
      capabilities: Array.isArray(body.capabilities) ? body.capabilities : [],
      keyOutcomes: Array.isArray(body.keyOutcomes) ? body.keyOutcomes : [],
      idealFor: Array.isArray(body.idealFor) ? body.idealFor : [],
      portfolioBullets: Array.isArray(body.portfolioBullets) ? body.portfolioBullets : [],
      exploreLabel: body.exploreLabel ? String(body.exploreLabel) : `Explore ${name}`,
      externalUrl: body.externalUrl ? sanitizeSafeUrl(body.externalUrl) : undefined,
      accentTint: String(body.accentTint || '#E51B2A'),
      logoLightUrl: body.logoLightUrl ? String(body.logoLightUrl) : undefined,
      logoDarkUrl: body.logoDarkUrl ? String(body.logoDarkUrl) : undefined,
      bannerImage: {
        src: String(body.bannerImage?.src || '/assets/images/journal-corporate-overview.jpg'),
        alt: String(body.bannerImage?.alt || `${name} banner`),
        focalPointClass: String(body.bannerImage?.focalPointClass || 'object-center'),
      },
      gallery: Array.isArray(body.gallery) ? body.gallery : [],
      seo: body.seo ?? {},
      displayOrder:
        typeof body.displayOrder === 'number'
          ? body.displayOrder
          : getFullCmsState().brands.length + 1,
      isActive: body.isActive !== false,
    };

    updatePersistedCmsState(
      (curr) => ({
        ...curr,
        cms: {
          ...curr.cms,
          brands: [...curr.cms.brands.filter((b) => b.id !== saved.id), saved].sort(
            (a, b) => a.displayOrder - b.displayOrder
          ),
        },
      }),
      { bumpCmsTimestamp: true }
    );

    await syncBrandToSupabase(saved);
    logAdminAction(req as AuthenticatedAdminRequest, 'brands', 'update', `Saved brand "${saved.name}"`);
    res.status(201).json({ brand: saved });
  });

  app.delete(
    '/api/admin/brands/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            brands: curr.cms.brands.filter((b) => b.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteBrandFromSupabase(id);
      logAdminAction(req as AuthenticatedAdminRequest, 'brands', 'delete', `Deleted brand (${id})`);
      res.json({ deleted: true });
    }
  );

  /* --------------------------- NEWS CATEGORIES ---------------------------- */

  app.post(
    '/api/admin/news-categories',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const body = (req.body ?? {}) as Partial<NewsCategoryEntity>;
      const label = String(body.label || '').trim().slice(0, 60);
      if (!label) {
        res.status(400).json({ error: 'News category label is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || label, 'news-category');
      const category: NewsCategoryEntity = {
        id: body.id || slug,
        slug,
        label,
        displayOrder:
          typeof body.displayOrder === 'number'
            ? body.displayOrder
            : getFullCmsState().newsCategories.length + 1,
      };

      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            newsCategories: [
              ...curr.cms.newsCategories.filter((c) => c.id !== category.id),
              category,
            ].sort((a, b) => a.displayOrder - b.displayOrder),
          },
        }),
        { bumpCmsTimestamp: true }
      );

      await syncNewsCategoryToSupabase(category);
      res.status(201).json({ category });
    }
  );

  app.delete(
    '/api/admin/news-categories/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            newsCategories: curr.cms.newsCategories.filter((c) => c.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteNewsCategoryFromSupabase(id);
      res.json({ deleted: true });
    }
  );

  /* -------------------------------- NEWS ---------------------------------- */

  app.post('/api/admin/news', requireAdminAuth(['super_admin', 'editor']), async (req, res) => {
    const body = (req.body ?? {}) as Partial<CmsNewsArticle>;
    const title = String(body.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'News headline/title is required.' });
      return;
    }

    const slug = sanitizeSlug(body.slug || title, 'article');
    const id = body.id || `news-${crypto.randomUUID().slice(0, 8)}`;

    const brandIds =
      Array.isArray(body.brandIds) && body.brandIds.length > 0
        ? Array.from(new Set(body.brandIds.filter(Boolean)))
        : [String(body.brandId || '360')];
    const primaryBrandId = brandIds[0] || '360';

    const categories =
      Array.isArray(body.categories) && body.categories.length > 0
        ? Array.from(new Set(body.categories.filter(Boolean)))
        : [String(body.category || 'Company News')];
    const primaryCategory = categories[0] || 'Company News';

    const fullCms = getFullCmsState();
    const matchedBrandNames = brandIds
      .map((bid) => {
        if (bid === '360') return '360 Management';
        return fullCms.brands.find((b) => b.id === bid)?.name || bid;
      })
      .filter(Boolean);

    const saved: CmsNewsArticle = {
      id,
      slug,
      title,
      category: primaryCategory,
      categories,
      brandId: primaryBrandId,
      brandIds,
      divisionName:
        String(body.divisionName || '').trim() || matchedBrandNames.join(' · ') || '360 Management',
      logoUrl: body.logoUrl ? String(body.logoUrl) : undefined,
      publishedAt: String(body.publishedAt || new Date().toISOString().slice(0, 10)),
      publishedLabel: String(body.publishedLabel || 'Official Group Briefing'),
      readTime: String(body.readTime || '3 min read'),
      isSampleEntry: Boolean(body.isSampleEntry),
      isPublished: body.isPublished !== false,
      coverImage: {
        src: String(body.coverImage?.src || '/assets/images/journal-corporate-overview.jpg'),
        alt: String(body.coverImage?.alt || title),
        focalPointClass: String(body.coverImage?.focalPointClass || 'object-center'),
      },
      shortIntro: String(body.shortIntro || ''),
      content: Array.isArray(body.content) ? body.content.filter((p) => p.trim().length > 0) : [],
      keyHighlights: Array.isArray(body.keyHighlights)
        ? body.keyHighlights.filter((k) => k.trim().length > 0)
        : [],
      closingNote: body.closingNote ? String(body.closingNote) : undefined,
      gallery: Array.isArray(body.gallery) ? body.gallery : [],
      relatedSlugs: Array.isArray(body.relatedSlugs) ? body.relatedSlugs : [],
      seo: body.seo ?? {},
    };

    updatePersistedCmsState(
      (curr) => ({
        ...curr,
        cms: {
          ...curr.cms,
          news: [saved, ...curr.cms.news.filter((n) => n.id !== saved.id)].sort((a, b) =>
            b.publishedAt.localeCompare(a.publishedAt)
          ),
        },
      }),
      { bumpCmsTimestamp: true }
    );

    await syncNewsToSupabase(saved);
    logAdminAction(req as AuthenticatedAdminRequest, 'news', 'update', `Saved article "${saved.title}"`);
    res.status(201).json({ article: saved });
  });

  app.delete(
    '/api/admin/news/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            news: curr.cms.news.filter((n) => n.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteNewsFromSupabase(id);
      logAdminAction(req as AuthenticatedAdminRequest, 'news', 'delete', `Deleted article (${id})`);
      res.json({ deleted: true });
    }
  );

  /* -------------------------- CLIENTS & FEEDBACKS ------------------------- */

  app.post('/api/admin/clients', requireAdminAuth(['super_admin', 'editor']), async (req, res) => {
    const body = (req.body ?? {}) as Partial<ClientEntity>;
    const name = String(body.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }
    const slug = sanitizeSlug(body.slug || name, 'client');
    const saved: ClientEntity = {
      id: body.id || `client-${crypto.randomUUID().slice(0, 8)}`,
      slug,
      name,
      subtitle: body.subtitle ? String(body.subtitle) : '',
      accentColor: String(body.accentColor || '#1c4779'),
      logoUrl: body.logoUrl ? String(body.logoUrl) : undefined,
      websiteUrl: body.websiteUrl ? sanitizeSafeUrl(body.websiteUrl) : undefined,
      displayOrder:
        typeof body.displayOrder === 'number'
          ? body.displayOrder
          : getFullCmsState().clients.length + 1,
      isActive: body.isActive !== false,
    };

    updatePersistedCmsState(
      (curr) => ({
        ...curr,
        cms: {
          ...curr.cms,
          clients: [...curr.cms.clients.filter((c) => c.id !== saved.id), saved].sort(
            (a, b) => a.displayOrder - b.displayOrder
          ),
        },
      }),
      { bumpCmsTimestamp: true }
    );
    await syncClientToSupabase(saved);
    logAdminAction(req as AuthenticatedAdminRequest, 'clients', 'update', `Saved client "${saved.name}"`);
    res.status(201).json({ client: saved });
  });

  app.delete(
    '/api/admin/clients/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            clients: curr.cms.clients.filter((c) => c.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteClientFromSupabase(id);
      logAdminAction(req as AuthenticatedAdminRequest, 'clients', 'delete', `Deleted client (${id})`);
      res.json({ deleted: true });
    }
  );

  app.post(
    '/api/admin/feedbacks',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const body = (req.body ?? {}) as Partial<FeedbackEntity>;
      const company = String(body.company || '').trim();
      const quote = String(body.quote || '').trim();
      if (!company || !quote) {
        res.status(400).json({ error: 'Company name and quote are required.' });
        return;
      }

      const saved: FeedbackEntity = {
        id: body.id || `fb-${crypto.randomUUID().slice(0, 8)}`,
        company,
        quote,
        author: String(body.author || 'Leadership Team'),
        role: String(body.role || 'Client Partner'),
        initials:
          String(body.initials || '').trim().slice(0, 3).toUpperCase() ||
          company
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0] || '')
            .join('')
            .toUpperCase() ||
          'CM',
        avatarUrl: body.avatarUrl ? String(body.avatarUrl) : undefined,
        displayOrder:
          typeof body.displayOrder === 'number'
            ? body.displayOrder
            : getFullCmsState().feedbacks.length + 1,
        isActive: body.isActive !== false,
      };

      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            feedbacks: [...curr.cms.feedbacks.filter((f) => f.id !== saved.id), saved].sort(
              (a, b) => a.displayOrder - b.displayOrder
            ),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await syncFeedbackToSupabase(saved);
      logAdminAction(
        req as AuthenticatedAdminRequest,
        'feedbacks',
        'update',
        `Saved client feedback from "${saved.company}"`
      );
      res.status(201).json({ feedback: saved });
    }
  );

  app.delete(
    '/api/admin/feedbacks/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            feedbacks: curr.cms.feedbacks.filter((f) => f.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteFeedbackFromSupabase(id);
      logAdminAction(req as AuthenticatedAdminRequest, 'feedbacks', 'delete', `Deleted feedback (${id})`);
      res.json({ deleted: true });
    }
  );

  /* ----------------------------- SEO ROUTES ------------------------------- */

  app.post('/api/admin/seo', requireAdminAuth(['super_admin', 'editor']), async (req, res) => {
    const body = (req.body ?? {}) as Partial<PageSeoRecord>;
    const routePath = normalizeRoutePath(body.routePath || '/');
    const saved: PageSeoRecord = {
      id: body.id || `seo-${sanitizeSlug(routePath === '/' ? 'home' : routePath, 'route')}`,
      routePath,
      pageLabel: String(body.pageLabel || routePath),
      metaTitle: String(body.metaTitle || ''),
      metaDescription: String(body.metaDescription || ''),
      ogTitle: String(body.ogTitle || body.metaTitle || ''),
      ogDescription: String(body.ogDescription || body.metaDescription || ''),
      ogImageUrl: body.ogImageUrl ? String(body.ogImageUrl) : undefined,
      keywords: String(body.keywords || ''),
      canonicalPath: normalizeRoutePath(body.canonicalPath || routePath),
      robots: String(body.robots || 'index, follow'),
    };

    updatePersistedCmsState(
      (curr) => ({
        ...curr,
        cms: {
          ...curr.cms,
          pageSeo: [...curr.cms.pageSeo.filter((p) => p.id !== saved.id && p.routePath !== saved.routePath), saved],
        },
      }),
      { bumpCmsTimestamp: true }
    );
    await syncSeoToSupabase(saved);
    logAdminAction(req as AuthenticatedAdminRequest, 'seo', 'update', `Saved SEO route ${saved.routePath}`);
    res.status(201).json({ seo: saved });
  });

  app.delete(
    '/api/admin/seo/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: {
            ...curr.cms,
            pageSeo: curr.cms.pageSeo.filter((p) => p.id !== id),
          },
        }),
        { bumpCmsTimestamp: true }
      );
      await deleteSeoFromSupabase(id);
      logAdminAction(req as AuthenticatedAdminRequest, 'seo', 'delete', `Deleted SEO route (${id})`);
      res.json({ deleted: true });
    }
  );

  /* --------------------------- ENQUIRIES INBOX ---------------------------- */

  app.get('/api/admin/enquiries', requireAdminAuth(), async (_req, res) => {
    const state = loadPersistedRuntimeState();
    const supabaseEnquiries = await fetchEnquiriesFromSupabase();
    let combined = state.enquiries;
    if (supabaseEnquiries && supabaseEnquiries.length > 0) {
      const seen = new Set(supabaseEnquiries.map((e) => e.id));
      combined = [
        ...supabaseEnquiries,
        ...state.enquiries.filter((e) => !seen.has(e.id)),
      ].sort((a, b) => b.submittedAtIso.localeCompare(a.submittedAtIso));
    }
    res.json({ enquiries: combined });
  });

  app.get('/api/admin/enquiries/export', requireAdminAuth(), async (_req, res) => {
    const state = loadPersistedRuntimeState();
    const supabaseEnquiries = await fetchEnquiriesFromSupabase();
    const combined =
      supabaseEnquiries && supabaseEnquiries.length > 0 ? supabaseEnquiries : state.enquiries;
    const buffer = await generateEnquiriesExcelBuffer(combined);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="360-management-enquiries-${stamp}.xlsx"`
    );
    res.send(buffer);
  });

  app.patch(
    '/api/admin/enquiries/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      const body = (req.body ?? {}) as { status?: EnquiryRecord['status']; notes?: string };
      let updated = null as EnquiryRecord | null;

      updatePersistedCmsState((curr) => ({
        ...curr,
        enquiries: curr.enquiries.map((item) => {
          if (item.id !== id) return item;
          updated = {
            ...item,
            status: body.status || item.status,
            notes: typeof body.notes === 'string' ? body.notes : item.notes,
            updatedAtIso: new Date().toISOString(),
          };
          return updated;
        }),
      }));

      if (!updated) {
        res.status(404).json({ error: 'Enquiry not found.' });
        return;
      }

      const savedEnquiry: EnquiryRecord = updated;
      await updateEnquiryInSupabase(savedEnquiry);
      logAdminAction(
        req as AuthenticatedAdminRequest,
        'enquiries',
        'update',
        `Updated enquiry ${savedEnquiry.referenceId} (${savedEnquiry.status})`
      );
      res.json({ enquiry: savedEnquiry });
    }
  );

  app.post(
    '/api/admin/enquiries/bulk',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const body = (req.body ?? {}) as {
        action?: 'status' | 'delete';
        ids?: string[];
        status?: EnquiryRecord['status'];
      };
      const ids = Array.isArray(body.ids)
        ? Array.from(new Set(body.ids.map((v) => String(v).trim()).filter(Boolean))).slice(0, 100)
        : [];
      if (ids.length === 0) {
        res.status(400).json({ error: 'Select at least one enquiry.' });
        return;
      }

      const idSet = new Set(ids);
      if (body.action === 'delete') {
        updatePersistedCmsState((curr) => ({
          ...curr,
          enquiries: curr.enquiries.filter((e) => !idSet.has(e.id)),
        }));
        await Promise.all(ids.map((id) => deleteEnquiryFromSupabase(id)));
        logAdminAction(
          req as AuthenticatedAdminRequest,
          'enquiries',
          'bulk',
          `Deleted ${ids.length} enquiries`
        );
        res.json({ affected: ids.length });
        return;
      }

      if (
        body.action === 'status' &&
        (body.status === 'new' || body.status === 'in_review' || body.status === 'resolved')
      ) {
        const nextStatus = body.status;
        const updatedList: EnquiryRecord[] = [];
        const nowIso = new Date().toISOString();
        updatePersistedCmsState((curr) => ({
          ...curr,
          enquiries: curr.enquiries.map((e) => {
            if (!idSet.has(e.id)) return e;
            const next = { ...e, status: nextStatus, updatedAtIso: nowIso };
            updatedList.push(next);
            return next;
          }),
        }));
        await Promise.all(updatedList.map((item) => updateEnquiryInSupabase(item)));
        logAdminAction(
          req as AuthenticatedAdminRequest,
          'enquiries',
          'bulk',
          `Set ${updatedList.length} enquiries to ${nextStatus.replace('_', ' ')}`
        );
        res.json({ affected: updatedList.length });
        return;
      }

      res.status(400).json({ error: 'Invalid bulk enquiry action.' });
    }
  );

  app.delete(
    '/api/admin/enquiries/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      updatePersistedCmsState((curr) => ({
        ...curr,
        enquiries: curr.enquiries.filter((e) => e.id !== id),
      }));
      await deleteEnquiryFromSupabase(id);
      logAdminAction(req as AuthenticatedAdminRequest, 'enquiries', 'delete', `Deleted enquiry (${id})`);
      res.json({ deleted: true });
    }
  );

  /* ----------------------------- MEDIA LIBRARY ---------------------------- */

  app.get('/api/admin/media', requireAdminAuth(), async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const supabaseMedia = await listMediaFromSupabaseStorage(forceRefresh);
    res.json({ media: getAllMediaLibraryItems(supabaseMedia) });
  });

  app.post(
    '/api/admin/media/upload',
    requireAdminAuth(['super_admin', 'editor']),
    (req, res) => {
      uploadMiddleware.single('file')(req, res, async (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Upload failed.' });
          return;
        }
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Please choose an image or video file to upload.' });
          return;
        }
        try {
          const folder = String(req.body?.folder || req.query?.folder || 'uploads');

          // Prefer Supabase Storage first (auto-creates bucket & folder paths if configured)
          const cloudItem = await uploadMediaToSupabaseStorage({
            originalName: file.originalname,
            mimeType: file.mimetype,
            buffer: file.buffer,
            folder,
          });
          if (cloudItem) {
            recordMediaLibraryItem(cloudItem);
            logAdminAction(
              req as AuthenticatedAdminRequest,
              'media',
              'create',
              `Uploaded media "${cloudItem.name}" to cloud`
            );
            res.status(201).json({ item: cloudItem, storageTarget: 'supabase' });
            return;
          }

          const item = saveUploadedFileLocally({
            originalName: file.originalname,
            mimeType: file.mimetype,
            buffer: file.buffer,
            folder,
          });
          logAdminAction(
            req as AuthenticatedAdminRequest,
            'media',
            'create',
            `Uploaded media "${item.name}"`
          );
          res.status(201).json({
            item,
            storageTarget: isProjectUploadsWritable() ? 'local-disk' : 'ephemeral-tmp',
          });
        } catch (saveErr) {
          res
            .status(400)
            .json({ error: saveErr instanceof Error ? saveErr.message : 'Upload error.' });
        }
      });
    }
  );

  app.post(
    '/api/admin/media/bulk-delete',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const body = (req.body ?? {}) as { ids?: string[] };
      const ids = Array.isArray(body.ids)
        ? Array.from(new Set(body.ids.map((v) => String(v).trim()).filter(Boolean))).slice(0, 60)
        : [];
      if (ids.length === 0) {
        res.status(400).json({ error: 'Select at least one media item to delete.' });
        return;
      }

      const allMedia = getAllMediaLibraryItems(await listMediaFromSupabaseStorage());
      let deletedCount = 0;
      for (const id of ids) {
        const target = allMedia.find((m) => m.id === id);
        const localRes = deleteUploadedMediaLocally(id);
        let cloudDeleted = false;
        if (target && /^https?:\/\//i.test(target.url)) {
          cloudDeleted = await deleteMediaFromSupabaseStorage(target.url);
        }
        if (localRes.deleted || cloudDeleted) deletedCount += 1;
      }
      logAdminAction(
        req as AuthenticatedAdminRequest,
        'media',
        'bulk',
        `Deleted ${deletedCount} media assets`
      );
      res.json({ deletedCount });
    }
  );

  app.delete(
    '/api/admin/media/:id',
    requireAdminAuth(['super_admin', 'editor']),
    async (req, res) => {
      const id = String(req.params.id);
      const allMedia = getAllMediaLibraryItems(await listMediaFromSupabaseStorage());
      const target = allMedia.find((m) => m.id === id);
      const localRes = deleteUploadedMediaLocally(id);
      let cloudDeleted = false;
      if (target && /^https?:\/\//i.test(target.url)) {
        cloudDeleted = await deleteMediaFromSupabaseStorage(target.url);
      }
      logAdminAction(
        req as AuthenticatedAdminRequest,
        'media',
        'delete',
        `Deleted media asset "${target?.name || id}"`
      );
      res.json({ deleted: localRes.deleted || cloudDeleted });
    }
  );

  /* ------------------------------ CMS USERS ------------------------------- */

  app.get('/api/admin/users', requireAdminAuth(), async (_req, res) => {
    await ensureAuthBackupHydrated();
    const state = loadPersistedRuntimeState();
    const envCfg = getEnvAdminConfig();
    const rootAdminEntry: CmsUserAccount = {
      id: 'root-admin',
      fullName: state.rootAdminHash?.fullName || 'Primary Super Administrator',
      email: envCfg?.email || state.rootAdminHash?.email || 'admin@360management.lk',
      role: 'super_admin',
      isActive: true,
      isRootAdmin: true,
      createdAtIso: state.rootAdminHash?.claimedAtIso || '2026-01-01T00:00:00.000Z',
    };
    res.json({ users: [rootAdminEntry, ...state.users.map(sanitizeUserAccount)] });
  });

  app.post('/api/admin/users', requireAdminAuth(['super_admin']), async (req, res) => {
    await ensureAuthBackupHydrated();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = String(body.fullName || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 140);
    const password = String(body.password || '');
    const role: CmsUserAccount['role'] =
      body.role === 'super_admin'
        ? 'super_admin'
        : body.role === 'viewer'
          ? 'viewer'
          : 'editor';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const state = loadPersistedRuntimeState();
    if (
      state.users.some((u) => u.email.toLowerCase() === email) ||
      state.rootAdminHash?.email === email
    ) {
      res.status(409).json({ error: 'A CMS user with this email already exists.' });
      return;
    }

    const created = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      fullName,
      email,
      role,
      isActive: true,
      isRootAdmin: false,
      createdAtIso: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    const nextState = updatePersistedCmsState((curr) => ({
      ...curr,
      users: [...curr.users, created],
    }));
    await syncAdminAuthBackupToSupabase({
      rootAdminHash: nextState.rootAdminHash,
      users: nextState.users,
    });

    res.status(201).json({ user: sanitizeUserAccount(created) });
  });

  app.patch('/api/admin/users/:id', requireAdminAuth(['super_admin']), async (req, res) => {
    await ensureAuthBackupHydrated();
    const id = String(req.params.id);
    if (id === 'root-admin') {
      res.status(400).json({ error: 'Root Administrator role is protected.' });
      return;
    }

    const body = (req.body ?? {}) as {
      fullName?: string;
      role?: CmsUserAccount['role'];
      isActive?: boolean;
      password?: string;
    };

    let updated: CmsUserAccount | null = null;
    const nextState = updatePersistedCmsState((curr) => ({
      ...curr,
      users: curr.users.map((u) => {
        if (u.id !== id) return u;
        const nextUser = {
          ...u,
          fullName: body.fullName ? body.fullName.trim().slice(0, 80) : u.fullName,
          role: body.role || u.role,
          isActive: typeof body.isActive === 'boolean' ? body.isActive : u.isActive,
          passwordHash:
            body.password && body.password.length >= 8
              ? hashPassword(body.password)
              : u.passwordHash,
        };
        updated = sanitizeUserAccount(nextUser);
        return nextUser;
      }),
    }));

    if (!updated) {
      res.status(404).json({ error: 'CMS user not found.' });
      return;
    }
    await syncAdminAuthBackupToSupabase({
      rootAdminHash: nextState.rootAdminHash,
      users: nextState.users,
    });
    res.json({ user: updated });
  });

  app.delete('/api/admin/users/:id', requireAdminAuth(['super_admin']), async (req, res) => {
    await ensureAuthBackupHydrated();
    const id = String(req.params.id);
    if (id === 'root-admin') {
      res.status(400).json({ error: 'Root Administrator cannot be deleted.' });
      return;
    }
    const nextState = updatePersistedCmsState((curr) => ({
      ...curr,
      users: curr.users.filter((u) => u.id !== id),
    }));
    await syncAdminAuthBackupToSupabase({
      rootAdminHash: nextState.rootAdminHash,
      users: nextState.users,
    });
    logAdminAction(
      req as AuthenticatedAdminRequest,
      'users',
      'delete',
      `Deleted CMS user (${id})`
    );
    res.json({ deleted: true });
  });

  /* ------------------------ BACKUP EXPORT & RESTORE ----------------------- */

  app.get(
    '/api/admin/backup/export',
    requireAdminAuth(['super_admin']),
    async (req: AuthenticatedAdminRequest, res) => {
      const { cms } = await ensureAdminCmsLoaded(false);
      const state = loadPersistedRuntimeState();
      const stamp = new Date().toISOString().slice(0, 10);
      const payload = {
        schemaVersion: 1,
        exportedAtIso: new Date().toISOString(),
        exportedBy: req.adminUser?.email || 'super_admin',
        cms,
        enquiries: state.enquiries,
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="360-cms-backup-${stamp}.json"`
      );
      res.send(JSON.stringify(payload, null, 2));
    }
  );

  app.post(
    '/api/admin/backup/import',
    requireAdminAuth(['super_admin']),
    async (req: AuthenticatedAdminRequest, res) => {
      const validation = validateBackupPayload(req.body);
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const mergedCms = mergePublicCmsWithDefaults(validation.cms);
      updatePersistedCmsState(
        (curr) => ({
          ...curr,
          cms: mergedCms,
        }),
        { bumpCmsTimestamp: true }
      );
      invalidateCmsReadCaches(false);

      // Best-effort sync to Supabase if write-configured
      await syncSettingsToSupabase(mergedCms.settings);
      await Promise.all([
        ...mergedCms.brandCategories.map((c) => syncBrandCategoryToSupabase(c)),
        ...mergedCms.brands.map((b) => syncBrandToSupabase(b)),
        ...mergedCms.newsCategories.map((c) => syncNewsCategoryToSupabase(c)),
        ...mergedCms.news.map((n) => syncNewsToSupabase(n)),
        ...mergedCms.clients.map((c) => syncClientToSupabase(c)),
        ...mergedCms.feedbacks.map((f) => syncFeedbackToSupabase(f)),
        ...mergedCms.pageSeo.map((s) => syncSeoToSupabase(s)),
      ]);

      logAdminAction(
        req,
        'backup',
        'restore',
        `Restored CMS backup (${mergedCms.brands.length} brands, ${mergedCms.news.length} articles, ${mergedCms.clients.length} clients)`
      );
      res.json({
        restored: true,
        counts: {
          brands: mergedCms.brands.length,
          news: mergedCms.news.length,
          clients: mergedCms.clients.length,
          feedbacks: mergedCms.feedbacks.length,
          pageSeo: mergedCms.pageSeo.length,
        },
      });
    }
  );

  // Catch any unknown /api/* route as strict JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
