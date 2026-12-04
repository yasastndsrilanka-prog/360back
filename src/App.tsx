import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { BrandApertureMark } from './components/BrandLoader';

const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminSitePagesPage = lazy(() => import('./pages/admin/AdminSitePagesPage'));
const AdminBrandsPage = lazy(() => import('./pages/admin/AdminBrandsPage'));
const AdminNewsPage = lazy(() => import('./pages/admin/AdminNewsPage'));
const AdminClientsPage = lazy(() => import('./pages/admin/AdminClientsPage'));
const AdminSeoPage = lazy(() => import('./pages/admin/AdminSeoPage'));
const AdminEnquiriesPage = lazy(() => import('./pages/admin/AdminEnquiriesPage'));
const AdminMediaPage = lazy(() => import('./pages/admin/AdminMediaPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminPreviewPage = lazy(() => import('./pages/admin/AdminPreviewPage'));

function PortalLoadingFallback() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f7f9]">
      <BrandApertureMark size={48} />
      <p className="text-[13px] font-medium text-neutral-500">Loading CMS Module...</p>
    </div>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PortalLoadingFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/login" element={<AdminLoginPage />} />
            <Route path="/overview" element={<AdminOverviewPage />} />
            <Route path="/site-pages" element={<AdminSitePagesPage />} />
            <Route path="/brands" element={<AdminBrandsPage />} />
            <Route path="/news" element={<AdminNewsPage />} />
            <Route path="/clients" element={<AdminClientsPage />} />
            <Route path="/seo" element={<AdminSeoPage />} />
            <Route path="/enquiries" element={<AdminEnquiriesPage />} />
            <Route path="/media" element={<AdminMediaPage />} />
            <Route path="/users" element={<AdminUsersPage />} />
            <Route path="/preview" element={<AdminPreviewPage />} />

            {/* Convenience aliases if someone visits /admin/* on the backend domain */}
            <Route path="/admin" element={<Navigate to="/overview" replace />} />
            <Route path="/admin/login" element={<Navigate to="/login" replace />} />
            <Route path="/admin/overview" element={<Navigate to="/overview" replace />} />
            <Route path="/admin/site-pages" element={<Navigate to="/site-pages" replace />} />
            <Route path="/admin/brands" element={<Navigate to="/brands" replace />} />
            <Route path="/admin/news" element={<Navigate to="/news" replace />} />
            <Route path="/admin/clients" element={<Navigate to="/clients" replace />} />
            <Route path="/admin/seo" element={<Navigate to="/seo" replace />} />
            <Route path="/admin/enquiries" element={<Navigate to="/enquiries" replace />} />
            <Route path="/admin/media" element={<Navigate to="/media" replace />} />
            <Route path="/admin/users" element={<Navigate to="/users" replace />} />
            <Route path="/admin/preview" element={<Navigate to="/preview" replace />} />

            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AdminAuthProvider>
  );
}
