import React, { useState } from 'react';
import { Check, Plus, Save, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ImageFieldControl } from '../../components/admin/ImageFieldControl';
import { RichTextInput } from '../../components/admin/RichTextInput';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  deleteClientPartner,
  deleteFeedbackItem,
  upsertClientPartner,
  upsertFeedbackItem,
} from '../../services/cmsAdminApi';
import type { ClientEntity } from '../../data/clients';
import type { FeedbackEntity } from '../../types/cms';
import { sanitizeSlug } from '../../utils/cmsHelpers';

export const AdminClientsPage: React.FC = () => {
  const { bootstrap, refreshBootstrap } = useAdminAuth();
  const clients = bootstrap?.cms.clients ?? [];
  const feedbacks = bootstrap?.cms.feedbacks ?? [];

  const [editingClient, setEditingClient] = useState<ClientEntity | null>(null);
  const [editingFeedback, setEditingFeedback] = useState<FeedbackEntity | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleSaveClient = async () => {
    if (!editingClient) return;
    setError('');
    try {
      await upsertClientPartner(editingClient);
      await refreshBootstrap(true);
      setEditingClient(null);
      setNotice('Client partner saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save client.');
    }
  };

  const handleSaveFeedback = async () => {
    if (!editingFeedback) return;
    setError('');
    try {
      await upsertFeedbackItem(editingFeedback);
      await refreshBootstrap(true);
      setEditingFeedback(null);
      setNotice('Client feedback saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save feedback.');
    }
  };

  return (
    <AdminShell
      title="Clients & Feedbacks Manager"
      subtitle="Manage Our Clients brand showcase logos, partner metadata, and Verified Client Feedback testimonials."
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4" /> {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* Client Partners Section */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6 mb-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-neutral-900">
            Client Partners ({clients.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setEditingClient({
                id: `client-${Date.now()}`,
                slug: `client-${Date.now().toString().slice(-4)}`,
                name: 'New Client Partner',
                subtitle: 'Sri Lanka',
                accentColor: '#1c4779',
                logoUrl: '',
                websiteUrl: '',
                displayOrder: clients.length + 1,
                isActive: true,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E51B2A] text-white text-[12.5px] font-semibold hover:bg-[#c81523] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Client
          </button>
        </div>

        {editingClient && (
          <div className="rounded-xl border-2 border-[#E51B2A]/30 bg-red-50/20 p-5 space-y-4">
            <h3 className="text-[14px] font-bold text-neutral-900">
              {clients.some((c) => c.id === editingClient.id)
                ? `Edit Client: ${editingClient.name}`
                : 'Add New Client Partner'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={editingClient.name}
                onChange={(e) =>
                  setEditingClient({
                    ...editingClient,
                    name: e.target.value,
                    slug: sanitizeSlug(e.target.value),
                  })
                }
                placeholder="Company Name"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
              />
              <input
                type="text"
                value={editingClient.subtitle || ''}
                onChange={(e) =>
                  setEditingClient({ ...editingClient, subtitle: e.target.value })
                }
                placeholder="Subtitle / Industry"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
              />
              <input
                type="url"
                value={editingClient.websiteUrl || ''}
                onChange={(e) =>
                  setEditingClient({ ...editingClient, websiteUrl: e.target.value })
                }
                placeholder="Website URL (optional)"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
              />
            </div>
            <ImageFieldControl
              label="Client Logo Image"
              value={editingClient.logoUrl || ''}
              onChange={(url) => setEditingClient({ ...editingClient, logoUrl: url })}
              folder="clients"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-[12.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveClient}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E51B2A] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Client
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {clients.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-neutral-200 p-3.5 flex items-center justify-between gap-3 hover:border-neutral-300 bg-neutral-50/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-white border border-neutral-200 flex items-center justify-center overflow-hidden shrink-0">
                  {c.logoUrl ? (
                    <img src={c.logoUrl} alt={c.name} className="w-full h-full object-contain p-1" />
                  ) : (
                    <span className="text-[11px] font-bold text-neutral-400">LOGO</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-neutral-900 truncate">{c.name}</p>
                  <p className="text-[11.5px] text-neutral-500 truncate">{c.subtitle || 'Partner'}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingClient(structuredClone(c))}
                  className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white text-[11.5px] font-semibold hover:border-[#E51B2A] cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteClientPartner(c.id);
                    await refreshBootstrap(true);
                  }}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Feedbacks Section */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-neutral-900">
            Client Feedbacks ({feedbacks.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setEditingFeedback({
                id: `fb-${Date.now()}`,
                company: 'Partner Organization',
                quote: 'Delivering excellence across operations.',
                author: 'Executive Director',
                role: 'Client Partner',
                initials: 'PO',
                displayOrder: feedbacks.length + 1,
                isActive: true,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 text-white text-[12.5px] font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Feedback
          </button>
        </div>

        {editingFeedback && (
          <div className="rounded-xl border-2 border-[#E51B2A]/30 bg-red-50/20 p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={editingFeedback.company}
                onChange={(e) =>
                  setEditingFeedback({ ...editingFeedback, company: e.target.value })
                }
                placeholder="Company Name"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
              />
              <input
                type="text"
                value={editingFeedback.author}
                onChange={(e) =>
                  setEditingFeedback({ ...editingFeedback, author: e.target.value })
                }
                placeholder="Author / Spokesperson"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
              />
              <input
                type="text"
                value={editingFeedback.role}
                onChange={(e) =>
                  setEditingFeedback({ ...editingFeedback, role: e.target.value })
                }
                placeholder="Designation / Role"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]"
              />
            </div>
            <RichTextInput
              label="Client Quote (Supports Bold & Italic)"
              value={editingFeedback.quote}
              onChange={(val) => setEditingFeedback({ ...editingFeedback, quote: val })}
              rows={3}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFeedback(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-[12.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveFeedback}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E51B2A] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Feedback
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {feedbacks.map((fb) => (
            <div key={fb.id} className="rounded-xl border border-neutral-200 p-4 space-y-2 bg-neutral-50/40">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[14px] font-bold text-neutral-900">{fb.company}</p>
                  <p className="text-[12px] text-neutral-500">
                    {fb.author} · {fb.role}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingFeedback(structuredClone(fb))}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white text-[11.5px] font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteFeedbackItem(fb.id);
                      await refreshBootstrap(true);
                    }}
                    className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-[13px] text-neutral-600 leading-relaxed">"{fb.quote}"</p>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
};
export default AdminClientsPage;
