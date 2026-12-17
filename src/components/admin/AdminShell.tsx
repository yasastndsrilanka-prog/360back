import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { BrandApertureMark } from '../BrandLoader';
import { CommandPaletteModal } from './CommandPaletteModal';

export interface AdminNavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { path: '/overview', label: 'Overview', icon: LayoutGrid },
  { path: '/site-pages', label: 'Site & Pages', icon: SlidersHorizontal },
  { path: '/brands', label: 'Brands', icon: Layers },
  { path: '/news', label: 'News & Journal', icon: FileText },
  { path: '/clients', label: 'Clients & Feedbacks', icon: Building2 },
  { path: '/seo', label: 'SEO & Routes', icon: Globe },
  { path: '/enquiries', label: 'Enquiries', icon: Mail },
  { path: '/media', label: 'Media Library', icon: ImageIcon },
  { path: '/users', label: 'CMS Users', icon: Users },
  { path: '/preview', label: 'Website Preview', icon: Eye },
];

interface AdminShellProps {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  title,
  subtitle,
  headerRight,
  children,
}) => {
  const {
    user,
    isChecking,
    bootstrap,
    isLoadingBootstrap,
    bootstrapError,
    refreshBootstrap,
    logout,
  } = useAdminAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const currentPath =
    (typeof window !== 'undefined' ? window.location.pathname : '/').replace(/\/+$/, '') || '/';

  useEffect(() => {
    if (user && !bootstrap && !isLoadingBootstrap && !bootstrapError) {
      void refreshBootstrap(false);
    }
  }, [user, bootstrap, isLoadingBootstrap, bootstrapError, refreshBootstrap]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    if (!isChecking && !user && typeof window !== 'undefined') {
      const target =
        currentPath && currentPath !== '/' && currentPath !== '/login'
          ? `/login?from=${encodeURIComponent(currentPath)}`
          : '/login';
      window.location.replace(target);
    }
  }, [isChecking, user, currentPath]);

  if (isChecking || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f7f9]">
        <BrandApertureMark size={48} />
        <p className="text-[13px] font-medium text-neutral-500">
          {isChecking ? 'Loading CMS Portal...' : 'Redirecting to Sign In...'}
        </p>
      </div>
    );
  }

  const publicSiteUrl =
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_PUBLIC_SITE_URL ||
    bootstrap?.cms.settings.company.siteOrigin ||
    'https://360management.lk';

  const roleLabel =
    user.role === 'super_admin'
      ? 'Super Administrator'
      : user.role === 'editor'
        ? 'Content Editor'
        : 'Read-Only Viewer';

  const newEnquiryCount = bootstrap?.enquiries.filter((e) => e.status === 'new').length ?? 0;

  const handleSignOut = async () => {
    await logout();
    window.location.assign('/login');
  };

  const storageMode = bootstrap?.storageMode;
  const syncBadgeLabel =
    storageMode === 'supabase-cloud'
      ? 'Supabase Cloud Sync Active'
      : storageMode === 'ephemeral-tmp'
        ? 'Temporary Storage'
        : 'Local Storage Sync Active';
  const syncBadgeMobileLabel =
    storageMode === 'supabase-cloud'
      ? 'Cloud Sync'
      : storageMode === 'ephemeral-tmp'
        ? 'Temp Storage'
        : 'Local Sync';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-neutral-200 select-none">
      {/* Brand Lockup */}
      <div className="px-5 pt-5 pb-4 border-b border-neutral-100">
        <a href="/overview" className="block">
          <img
            src="/assets/logo/360_Logo_-_Horizontal_Cropped.png"
            alt="360 Management"
            className="h-10 w-auto max-w-full object-contain"
          />
          <p className="mt-2 text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#E51B2A]">
            CMS BACKEND PORTAL
          </p>
        </a>

        {/* Quick Search Trigger */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setSearchOpen(true);
          }}
          aria-label="Open quick CMS search"
          className="mt-3.5 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50/80 hover:bg-neutral-100 text-[12.5px] text-neutral-500 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <span>Quick search...</span>
          </span>
          <kbd className="hidden sm:inline-block font-mono text-[10px] font-semibold text-neutral-400 bg-white border border-neutral-200 px-1.5 py-0.5 rounded">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Dedicated Page Route Navigation */}
      <nav aria-label="CMS Navigation" className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            currentPath === item.path || currentPath === `/admin${item.path}`;
          const showEnquiryBadge = item.path === '/enquiries' && newEnquiryCount > 0;
          return (
            <a
              key={item.path}
              href={item.path}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                isActive
                  ? 'bg-[#E51B2A] text-white shadow-sm font-semibold'
                  : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-neutral-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {showEnquiryBadge && (
                <span
                  className={`tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                    isActive ? 'bg-white/20 text-white' : 'bg-red-50 text-[#E51B2A]'
                  }`}
                >
                  {newEnquiryCount}
                </span>
              )}
            </a>
          );
        })}
      </nav>

      {/* Footer User & Sign Out */}
      <div className="p-4 border-t border-neutral-100 bg-neutral-50/70 space-y-2.5">
        <div>
          <p className="text-[12.5px] font-bold text-neutral-900 truncate">{roleLabel}</p>
          <p className="text-[11px] text-neutral-500 truncate">{user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={publicSiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-[12px] font-medium text-neutral-700 hover:border-neutral-300"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Site
          </a>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-[12px] font-medium text-neutral-700 hover:border-[#E51B2A] hover:text-[#E51B2A] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-neutral-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Header + Slide Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[82vw] h-full shadow-2xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Mobile Bar */}
        <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="w-9 h-9 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-700 cursor-pointer"
              aria-label="Toggle CMS Navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="text-[14px] font-bold text-neutral-900">CMS Portal</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open quick search"
              className="w-9 h-9 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-700 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                storageMode === 'ephemeral-tmp' ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> {syncBadgeMobileLabel}
            </span>
          </div>
        </div>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1380px] w-full mx-auto">
          {user.role === 'viewer' && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex items-center gap-2.5 text-[12.5px] font-medium text-amber-900">
              <Lock className="w-4 h-4 shrink-0 text-amber-700" />
              <span>
                You are signed in as a <strong>Read-Only Viewer</strong>. Editing, deleting, and
                publishing controls are disabled for your account.
              </span>
            </div>
          )}

          {/* Page Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-[13.5px] text-neutral-500">{subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {headerRight ?? (
                <>
                  <span
                    className={`hidden sm:inline-flex items-center gap-1.5 text-[12px] font-semibold ${
                      storageMode === 'ephemeral-tmp' ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {syncBadgeLabel}
                  </span>
                  <button
                    type="button"
                    disabled={isLoadingBootstrap}
                    onClick={() => void refreshBootstrap(true)}
                    aria-label="Refresh CMS sync"
                    title="Refresh data from storage"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:border-neutral-300 text-[12px] font-semibold text-neutral-700 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isLoadingBootstrap ? 'animate-spin' : ''}`}
                    />
                    Sync
                  </button>
                </>
              )}
            </div>
          </div>

          {!bootstrap ? (
            bootstrapError ? (
              <div className="py-16 max-w-md mx-auto text-center space-y-4">
                <BrandApertureMark size={44} />
                <div className="rounded-2xl border border-red-200 bg-white p-6 space-y-3 shadow-xs">
                  <p className="text-[15px] font-bold text-neutral-900">
                    Unable to load CMS data
                  </p>
                  <p className="text-[13px] text-neutral-600">{bootstrapError}</p>
                  <div className="flex items-center justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void refreshBootstrap(true)}
                      className="px-4 py-2 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13px] font-semibold cursor-pointer"
                    >
                      Retry Sync
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:border-neutral-400 text-neutral-700 text-[13px] font-semibold cursor-pointer"
                    >
                      Sign In Again
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <BrandApertureMark size={48} />
                <p className="text-[13px] font-medium text-neutral-500">Synchronizing CMS data...</p>
              </div>
            )
          ) : (
            children
          )}
        </main>
      </div>

      <CommandPaletteModal
        open={searchOpen}
        bootstrap={bootstrap}
        onClose={() => setSearchOpen(false)}
      />
    </div>
  );
};
