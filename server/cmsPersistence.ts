import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { buildDefaultPublicCmsData } from '../src/data/defaultCmsState';
import type {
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
  rootAdminHash?: {
    email: string;
    fullName: string;
    passwordHash: string;
    claimedAtIso: string;
  };
}

const RUNTIME_DIR = path.resolve(process.cwd(), '.cms-runtime-data');
const STATE_FILE = path.resolve(RUNTIME_DIR, 'cms-state.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

function listBundledAssets(): MediaLibraryItem[] {
  const items: MediaLibraryItem[] = [];
  const folders: Array<{ dir: string; prefix: string; folderLabel: string }> = [
    { dir: path.resolve(process.cwd(), 'public', 'assets', 'images'), prefix: '/assets/images', folderLabel: 'Site Images' },
    { dir: path.resolve(process.cwd(), 'public', 'assets', 'logo'), prefix: '/assets/logo', folderLabel: 'Brand Logos' },
    { dir: path.resolve(process.cwd(), 'public', 'assets', 'aistudio'), prefix: '/assets/aistudio', folderLabel: 'News & Editorial' },
  ];

  for (const entry of folders) {
    if (!fs.existsSync(entry.dir)) continue;
    try {
      const files = fs.readdirSync(entry.dir);
      for (const fileName of files) {
        if (!/\.(png|jpg|jpeg|webp|gif|svg|mp4|webm|mov)$/i.test(fileName)) continue;
        const fullPath = path.resolve(entry.dir, fileName);
        if (!fullPath.startsWith(entry.dir + path.sep)) continue;
        const stats = fs.statSync(fullPath);
        if (!stats.isFile()) continue;
        const isVideo = /\.(mp4|webm|mov)$/i.test(fileName);
        items.push({
          id: `asset-${crypto.createHash('md5').update(`${entry.prefix}/${fileName}`).digest('hex').slice(0, 10)}`,
          name: fileName,
          url: `${entry.prefix}/${fileName}`,
          folder: entry.folderLabel,
          mediaType: isVideo ? 'video' : 'image',
          sizeBytes: stats.size,
          uploadedAtIso: stats.mtime.toISOString(),
        });
      }
    } catch {
      // Ignore unreadable directories cleanly
    }
  }

  return items;
}

function createInitialState(): PersistedRuntimeState {
  return {
    cms: buildDefaultPublicCmsData(),
    enquiries: [],
    users: [],
    media: [],
  };
}

let memoryState: PersistedRuntimeState | null = null;

function ensureDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function loadPersistedRuntimeState(): PersistedRuntimeState {
  if (memoryState) return memoryState;

  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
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

export function savePersistedRuntimeState(next: PersistedRuntimeState): PersistedRuntimeState {
  memoryState = {
    ...next,
    cms: {
      ...next.cms,
      updatedAtIso: new Date().toISOString(),
    },
  };

  try {
    ensureDir(RUNTIME_DIR);
    fs.writeFileSync(STATE_FILE, JSON.stringify(memoryState, null, 2), 'utf8');
  } catch {
    // Keep in-memory state active even on read-only serverless filesystems
  }

  return memoryState;
}

export function getAllMediaLibraryItems(): MediaLibraryItem[] {
  const state = loadPersistedRuntimeState();
  const bundled = listBundledAssets();
  const existingUrls = new Set(state.media.map((m) => m.url));
  const combined = [...state.media];
  for (const b of bundled) {
    if (!existingUrls.has(b.url)) {
      combined.push(b);
    }
  }
  return combined;
}

export function saveUploadedFileLocally(params: {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  folder: string;
}): MediaLibraryItem {
  const safeFolder = String(params.folder || 'general')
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

  const targetDir = path.resolve(UPLOADS_DIR, safeFolder);
  if (!targetDir.startsWith(UPLOADS_DIR + path.sep) && targetDir !== UPLOADS_DIR) {
    throw new Error('Invalid upload folder path.');
  }
  ensureDir(targetDir);

  const resolvedFile = path.resolve(targetDir, fileName);
  if (!resolvedFile.startsWith(targetDir + path.sep)) {
    throw new Error('Invalid upload file path.');
  }

  fs.writeFileSync(resolvedFile, params.buffer);

  const isVideo = params.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(safeExt);
  const item: MediaLibraryItem = {
    id: `media-${crypto.randomUUID().slice(0, 8)}`,
    name: fileName,
    url: `/uploads/${safeFolder}/${fileName}`,
    folder: safeFolder,
    mediaType: isVideo ? 'video' : 'image',
    sizeBytes: params.buffer.length,
    uploadedAtIso: new Date().toISOString(),
  };

  const state = loadPersistedRuntimeState();
  savePersistedRuntimeState({
    ...state,
    media: [item, ...state.media],
  });

  return item;
}

export function deleteUploadedMediaLocally(mediaId: string): boolean {
  const state = loadPersistedRuntimeState();
  const target = state.media.find((m) => m.id === mediaId);
  if (!target) return false;

  if (target.url.startsWith('/uploads/')) {
    const rel = target.url.slice('/uploads/'.length);
    const resolved = path.resolve(UPLOADS_DIR, rel);
    if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
      } catch {
        // Ignore file delete errors
      }
    }
  }

  savePersistedRuntimeState({
    ...state,
    media: state.media.filter((m) => m.id !== mediaId),
  });
  return true;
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
