import React, { useState } from 'react';
import { ExternalLink, Monitor, RefreshCw, Smartphone } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { useAdminAuth } from '../../context/AdminAuthContext';

const PREVIEW_ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/news', label: 'News' },
  { path: '/brands', label: 'Brands' },
  { path: '/about', label: 'About Us' },
  { path: '/contact', label: 'Contact Us' },
  { path: '/clients', label: 'Clients' },
];

export const AdminPreviewPage: React.FC = () => {
  const { bootstrap } = useAdminAuth();
  const [route, setRoute] = useState('/');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);

  const baseOrigin = (
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_PUBLIC_SITE_URL ||
    bootstrap?.cms.settings.company.siteOrigin ||
    'https://360management.lk'
  ).replace(/\/+$/, '');
  const fullPreviewUrl = `${baseOrigin}${route}`;

  return (
    <AdminShell
      title="Live Website Preview"
      subtitle={`Inspect Desktop and Mobile views on ${baseOrigin} across every public route after saving CMS changes.`}
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
              device === 'desktop'
                ? 'bg-neutral-900 text-white'
                : 'bg-white border border-neutral-300 text-neutral-700'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" /> Desktop
          </button>
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
              device === 'mobile'
                ? 'bg-neutral-900 text-white'
                : 'bg-white border border-neutral-300 text-neutral-700'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> Mobile
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-[12px] font-semibold hover:border-[#E51B2A] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reload
          </button>
          <a
            href={fullPreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E51B2A] text-white text-[12px] font-semibold"
          >
            Open Tab <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2 mb-4">
        {PREVIEW_ROUTES.map((item) => (
          <button
            key={item.path}
            type="button"
            onClick={() => setRoute(item.path)}
            className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold cursor-pointer ${
              route === item.path
                ? 'bg-[#E51B2A] text-white'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-300'
            }`}
          >
            {item.label} ({item.path})
          </button>
        ))}
      </div>

      <div className="bg-neutral-200/70 rounded-2xl border border-neutral-300 p-4 flex justify-center overflow-hidden">
        <iframe
          key={`${fullPreviewUrl}-${reloadNonce}`}
          src={fullPreviewUrl}
          title="Live 360 Management Public Website Preview"
          className={`bg-white rounded-xl shadow-2xl border border-neutral-300 transition-all duration-300 ${
            device === 'mobile' ? 'w-[390px] h-[760px]' : 'w-full h-[760px]'
          }`}
        />
      </div>
    </AdminShell>
  );
};
export default AdminPreviewPage;
