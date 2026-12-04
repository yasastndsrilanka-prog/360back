import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AdminAuthProvider } from '../context/AdminAuthContext';
import '../index.css';

export function renderPortalPage(PageComponent: React.ComponentType): void {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  createRoot(rootEl).render(
    <AdminAuthProvider>
      <BrowserRouter>
        <PageComponent />
      </BrowserRouter>
    </AdminAuthProvider>
  );
}
