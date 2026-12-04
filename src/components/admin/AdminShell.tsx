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
  LogOut,
  Mail,
  Menu,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { BrandApertureMark } from '../BrandLoader';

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

  const handleSignOut = async () => {
    await logout();
    window.location.assign('/login');
  };

  const storageMode = bootstrap?.storageMode;
  const syncBadgeLabel =
    storageMode === 'supabase-cloud'
      ? 'Supabase Cloud Sync Active'
      : storageMode === 'ephemeral-tmp'
        ? 'Temporary Storage (Add Supabase Key)'
        : 'Local Storage Sync Active';
  const syncBadgeMobileLabel =
    storageMode === 'supabase-cloud'
      ? 'Supabase Sync'
      : storageMode === 'ephemeral-tmp'
        ? 'Temp Storage'
        : 'Local Sync';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-neutral-200 select-none">
      {/* Brand Lockup */}
      <div className="px-5 pt-6 pb-4 border-b border-neutral-100">
        <a href="/overview" className="block">
          <img
            src="/assets/logo/360_Logo_-_Horizontal_Cropped.png"
            alt="360 Management"
            className="h-10 w-auto max-w-full object-contain"
          />
          <p className="mt-2.5 text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#E51B2A]">
            CMS BACKEND PORTAL
          </p>
        </a>
      </div>

      {/* Dedicated Page Route Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            currentPath === item.path || currentPath === `/admin${item.path}`;
          return (
            <a
              key={item.path}
              href={item.path}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                isActive
                  ? 'bg-[#E51B2A] text-white shadow-sm font-semibold'
                  : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-neutral-500'}`} />
              <span>{item.label}</span>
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
        <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="w-9 h-9 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-700"
              aria-label="Toggle CMS Navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="text-[14px] font-bold text-neutral-900">CMS Portal</span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
              storageMode === 'ephemeral-tmp'
                ? 'bg-amber-50 border-amber-200 text-amber-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> {syncBadgeMobileLabel}
          </span>
        </div>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1380px] w-full mx-auto">
          {/* Page Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-[13.5px] text-neutral-500">{subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {headerRight ?? (
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12px] font-semibold ${
                    storageMode === 'ephemeral-tmp'
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {syncBadgeLabel}
                </span>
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
    </div>
  );
};
