import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { buildDefaultPublicCmsData } from '../src/data/defaultCmsState';
import type {
  AuditLogEntry,
  CmsPublicData,
  CmsUserAccount,
  EnquiryRecord,
  MediaLibraryItem,
} from '../src/types/cms';
import { hashPassword } from './adminAuth';

export interface StoredCmsUser extends CmsUserAccount {
  passwordHash: string;
}

export interface PersistedRuntimeState {
  cms: CmsPublicData;
  enquiries: EnquiryRecord[];
  users: StoredCmsUser[];
  media: MediaLibraryItem[];
  auditLogs?: AuditLogEntry[];
  rootAdminHash?: {
    email: string;
    fullName: string;
    passwordHash: string;
    claimedAtIso: string;
  };
}

const PROJECT_RUNTIME_DIR = path.resolve(process.cwd(), '.cms-runtime-data');
const TMP_RUNTIME_DIR = path.resolve(os.tmpdir(), '360-cms-runtime');

const PROJECT_UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const TMP_UPLOADS_DIR = path.resolve(os.tmpdir(), '360-cms-uploads');

const DEFAULT_UPLOAD_SUBFOLDERS = [
  'news',
  'news-gallery',
  'brands',
  'brand-logos',
  'clients',
  'client-logos',
  'logos',
  'heroes',
  'page-heroes',
  'story',
  'home',
  'team',
  'tablet-ads',
  'cms-uploads',
  'social-share',
  'general',
  'uploads',
];

function ensureDir(dirPath: string): boolean {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

function resolveWritableRuntimeDir(): string {
  if (ensureDir(PROJECT_RUNTIME_DIR)) {
    try {
      fs.accessSync(PROJECT_RUNTIME_DIR, fs.constants.W_OK);
      return PROJECT_RUNTIME_DIR;
    } catch {
      // Fall back to os.tmpdir()
    }
  }
  ensureDir(TMP_RUNTIME_DIR);
  return TMP_RUNTIME_DIR;
}

function resolveWritableUploadsDir(): { dir: string; isTmp: boolean } {
  if (ensureDir(PROJECT_UPLOADS_DIR)) {
    try {
      fs.accessSync(PROJECT_UPLOADS_DIR, fs.constants.W_OK);
      return { dir: PROJECT_UPLOADS_DIR, isTmp: false };
    } catch {
      // Read-only project filesystem (e.g., /var/task on serverless)
    }
  }
  ensureDir(TMP_UPLOADS_DIR);
  return { dir: TMP_UPLOADS_DIR, isTmp: true };
}

export function ensureStorageDirectories(): {
  runtimeDir: string;
  uploadsDir: string;
  isTmpFallback: boolean;
} {
  const runtimeDir = resolveWritableRuntimeDir();
  const uploads = resolveWritableUploadsDir();
  for (const sub of DEFAULT_UPLOAD_SUBFOLDERS) {
    ensureDir(path.resolve(uploads.dir, sub));
  }
  return {
    runtimeDir,
    uploadsDir: uploads.dir,
    isTmpFallback: uploads.isTmp,
  };
}

export function getResolvedUploadsDirectories(): string[] {
  const dirs: string[] = [];
  if (fs.existsSync(PROJECT_UPLOADS_DIR)) dirs.push(PROJECT_UPLOADS_DIR);
  if (fs.existsSync(TMP_UPLOADS_DIR) && TMP_UPLOADS_DIR !== PROJECT_UPLOADS_DIR) {
    dirs.push(TMP_UPLOADS_DIR);
  }
  return dirs;
}

export function isProjectUploadsWritable(): boolean {
  return !resolveWritableUploadsDir().isTmp;
}

// Automatically ensure directories exist on startup
ensureStorageDirectories();

function getStateFilePath(): string {
  const dir = resolveWritableRuntimeDir();
  return path.resolve(dir, 'cms-state.json');
}

function scanMediaDirRecursive(
  baseDir: string,
  urlPrefix: string,
  folderLabelOverride?: string
): MediaLibraryItem[] {
  if (!fs.existsSync(baseDir)) return [];
  const items: MediaLibraryItem[] = [];

  try {
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.resolve(baseDir, entry.name);
      if (!fullPath.startsWith(baseDir + path.sep)) continue;
      if (entry.isDirectory()) {
        items.push(
          ...scanMediaDirRecursive(
            fullPath,
            `${urlPrefix}/${entry.name}`,
            folderLabelOverride || entry.name
          )
        );
        continue;
      }
      if (!entry.isFile()) continue;
      if (!/\.(png|jpg|jpeg|webp|gif|svg|mp4|webm|mov)$/i.test(entry.name)) continue;
      const stats = fs.statSync(fullPath);
      const isVideo = /\.(mp4|webm|mov)$/i.test(entry.name);
      items.push({
        id: `asset-${crypto.createHash('md5').update(`${urlPrefix}/${entry.name}`).digest('hex').slice(0, 10)}`,
        name: entry.name,
        url: `${urlPrefix}/${entry.name}`,
        folder: folderLabelOverride || 'uploads',
        mediaType: isVideo ? 'video' : 'image',
        sizeBytes: stats.size,
        uploadedAtIso: stats.mtime.toISOString(),
      });
    }
  } catch {
    // Ignore unreadable directories cleanly
  }

  return items;
}

function listBundledAssets(): MediaLibraryItem[] {
  const folders: Array<{ dir: string; prefix: string; folderLabel: string }> = [
    {
      dir: path.resolve(process.cwd(), 'public', 'assets', 'images'),
      prefix: '/assets/images',
      folderLabel: 'Site Images',
    },
    {
      dir: path.resolve(process.cwd(), 'public', 'assets', 'logo'),
      prefix: '/assets/logo',
      folderLabel: 'Brand Logos',
    },
  ];

  const items: MediaLibraryItem[] = [];
  for (const entry of folders) {
    items.push(...scanMediaDirRecursive(entry.dir, entry.prefix, entry.folderLabel));
  }

  // Also include any files already saved inside public/uploads or tmp uploads
  if (fs.existsSync(PROJECT_UPLOADS_DIR)) {
    items.push(...scanMediaDirRecursive(PROJECT_UPLOADS_DIR, '/uploads'));
  }
  if (fs.existsSync(TMP_UPLOADS_DIR)) {
    items.push(...scanMediaDirRecursive(TMP_UPLOADS_DIR, '/api/uploads'));
  }

  return items;
}

function createInitialState(): PersistedRuntimeState {
  return {
    cms: buildDefaultPublicCmsData(),
    enquiries: [],
    users: [],
    media: [],
    auditLogs: [],
  };
}

let memoryState: PersistedRuntimeState | null = null;

export function loadPersistedRuntimeState(): PersistedRuntimeState {
  if (memoryState) return memoryState;

  try {
    const stateFile = getStateFilePath();
    if (fs.existsSync(stateFile)) {
      const raw = fs.readFileSync(stateFile, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedRuntimeState>;
      const fallback = createInitialState();
      memoryState = {
        cms: parsed.cms
          ? {
              ...fallback.cms,
              ...parsed.cms,
              settings: {
                ...fallback.cms.settings,
                ...(parsed.cms.settings ?? {}),
                company: {
                  ...fallback.cms.settings.company,
                  ...(parsed.cms.settings?.company ?? {}),
                },
                branding: {
                  ...fallback.cms.settings.branding,
                  ...(parsed.cms.settings?.branding ?? {}),
                },
                seoIntegration: {
                  ...fallback.cms.settings.seoIntegration,
                  ...(parsed.cms.settings?.seoIntegration ?? {}),
                },
                brandTabletShowcase: {
                  ...fallback.cms.settings.brandTabletShowcase,
                  ...(parsed.cms.settings?.brandTabletShowcase ?? {}),
                },
                aboutPage: {
                  ...fallback.cms.settings.aboutPage,
                  ...(parsed.cms.settings?.aboutPage ?? {}),
                },
              },
            }
          : fallback.cms,
        enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        media: Array.isArray(parsed.media) ? parsed.media : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(0, 200) : [],
        rootAdminHash: parsed.rootAdminHash,
      };
      return memoryState;
    }
  } catch {
    // Fall back to clean defaults if runtime JSON is unreadable
  }

  memoryState = createInitialState();
  return memoryState;
}

export function savePersistedRuntimeState(
  next: PersistedRuntimeState,
  options?: { bumpCmsTimestamp?: boolean }
): PersistedRuntimeState {
  memoryState = {
    ...next,
    cms: {
      ...next.cms,
      updatedAtIso: options?.bumpCmsTimestamp
        ? new Date().toISOString()
        : next.cms.updatedAtIso,
    },
  };

  try {
    const stateFile = getStateFilePath();
    ensureDir(path.dirname(stateFile));
    fs.writeFileSync(stateFile, JSON.stringify(memoryState, null, 2), 'utf8');
  } catch {
    // Keep in-memory state active even on read-only serverless filesystems
  }

  return memoryState;
}

export function recordMediaLibraryItem(item: MediaLibraryItem): void {
  const state = loadPersistedRuntimeState();
  savePersistedRuntimeState({
    ...state,
    media: [item, ...state.media.filter((m) => m.url !== item.url)],
  });
}

export function getAllMediaLibraryItems(extraCloudItems: MediaLibraryItem[] = []): MediaLibraryItem[] {
  const state = loadPersistedRuntimeState();
  const bundled = listBundledAssets();
  const seenUrls = new Set<string>();
  const combined: MediaLibraryItem[] = [];

  for (const item of [...extraCloudItems, ...state.media, ...bundled]) {
    if (!item?.url || seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    combined.push(item);
  }

  return combined;
}

export function saveUploadedFileLocally(params: {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  folder: string;
}): MediaLibraryItem {
  const safeFolder =
    String(params.folder || 'general')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'general';
  const extRaw = path.extname(params.originalName || '').toLowerCase();
  const safeExt = /^\.[a-z0-9]{1,8}$/.test(extRaw) ? extRaw : '.bin';
  const baseName =
    path
      .basename(params.originalName || 'upload', extRaw)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'asset';
  const fileName = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${baseName}${safeExt}`;

  const uploadsTarget = resolveWritableUploadsDir();
  const targetDir = path.resolve(uploadsTarget.dir, safeFolder);
  if (!targetDir.startsWith(uploadsTarget.dir + path.sep) && targetDir !== uploadsTarget.dir) {
    throw new Error('Invalid upload folder path.');
  }
  if (!ensureDir(targetDir)) {
    throw new Error(`Unable to initialize upload directory for folder "${safeFolder}".`);
  }

  const resolvedFile = path.resolve(targetDir, fileName);
  if (!resolvedFile.startsWith(targetDir + path.sep)) {
    throw new Error('Invalid upload file path.');
  }

  fs.writeFileSync(resolvedFile, params.buffer);

  const isVideo = params.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(safeExt);
  const urlPrefix = uploadsTarget.isTmp ? '/api/uploads' : '/uploads';
  const item: MediaLibraryItem = {
    id: `media-${crypto.randomUUID().slice(0, 8)}`,
    name: fileName,
    url: `${urlPrefix}/${safeFolder}/${fileName}`,
    folder: safeFolder,
    mediaType: isVideo ? 'video' : 'image',
    sizeBytes: params.buffer.length,
    uploadedAtIso: new Date().toISOString(),
  };

  recordMediaLibraryItem(item);
  return item;
}

export function deleteUploadedMediaLocally(mediaId: string): { deleted: boolean; url?: string } {
  const state = loadPersistedRuntimeState();
  const target = state.media.find((m) => m.id === mediaId);

  if (target) {
    for (const prefix of ['/uploads/', '/api/uploads/']) {
      if (target.url.startsWith(prefix)) {
        const rel = target.url.slice(prefix.length);
        for (const baseDir of [PROJECT_UPLOADS_DIR, TMP_UPLOADS_DIR]) {
          const resolved = path.resolve(baseDir, rel);
          if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved)) {
            try {
              fs.unlinkSync(resolved);
            } catch {
              // Ignore file delete errors
            }
          }
        }
      }
    }

    savePersistedRuntimeState({
      ...state,
      media: state.media.filter((m) => m.id !== mediaId),
    });
    return { deleted: true, url: target.url };
  }

  return { deleted: false };
}

export function claimRootAdminPassword(params: {
  email: string;
  fullName: string;
  password: string;
}): StoredCmsUser {
  const state = loadPersistedRuntimeState();
  const normalizedEmail = params.email.trim().toLowerCase();
  const passwordHash = hashPassword(params.password);
  const nowIso = new Date().toISOString();

  savePersistedRuntimeState({
    ...state,
    rootAdminHash: {
      email: normalizedEmail,
      fullName: params.fullName.trim() || 'Primary Super Administrator',
      passwordHash,
      claimedAtIso: nowIso,
    },
  });

  return {
    id: 'root-admin',
    fullName: params.fullName.trim() || 'Primary Super Administrator',
    email: normalizedEmail,
    role: 'super_admin',
    isActive: true,
    isRootAdmin: true,
    createdAtIso: nowIso,
    passwordHash,
  };
}

export function appendAuditLogEntry(
  entry: Omit<AuditLogEntry, 'id' | 'timestampIso'>
): AuditLogEntry {
  const state = loadPersistedRuntimeState();
  const fullEntry: AuditLogEntry = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    timestampIso: new Date().toISOString(),
    ...entry,
  };
  const nextLogs = [fullEntry, ...(state.auditLogs ?? [])].slice(0, 200);
  savePersistedRuntimeState({
    ...state,
    auditLogs: nextLogs,
  });
  return fullEntry;
}

