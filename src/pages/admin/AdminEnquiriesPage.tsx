import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Mail, Save, Search, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ConfirmModal } from '../../components/admin/ConfirmModal';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  bulkUpdateEnquiries,
  deleteEnquiryRecord,
  downloadEnquiriesExcelFile,
  updateEnquiryRecord,
} from '../../services/cmsAdminApi';
import type { EnquiryRecord } from '../../types/cms';

export const AdminEnquiriesPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const canEdit = user?.role !== 'viewer';
  const enquiries = bootstrap?.enquiries ?? [];

  const [search, setSearch] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryRecord['status']>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState('');
  const [copiedRef, setCopiedRef] = useState('');
  const [exporting, setExporting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<
    { mode: 'single'; id: string; label: string } | { mode: 'bulk'; ids: string[] } | null
  >(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setNoteDrafts((prev) => {
      const next = { ...prev };
      for (const e of enquiries) {
        if (next[e.id] === undefined) next[e.id] = e.notes || '';
      }
      return next;
    });
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (
        q &&
        !e.fullName.toLowerCase().includes(q) &&
        !e.companyName.toLowerCase().includes(q) &&
        !e.corporateEmail.toLowerCase().includes(q) &&
        !e.interestedService.toLowerCase().includes(q) &&
        !e.referenceId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enquiries, search, statusFilter]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((e) => selectedIds.includes(e.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((e) => e.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      await downloadEnquiriesExcelFile();
      setNotice('Excel file exported successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleSaveNote = async (enq: EnquiryRecord) => {
    if (!canEdit) return;
    setSavingNoteId(enq.id);
    setError('');
    try {
      await updateEnquiryRecord(enq.id, { notes: noteDrafts[enq.id] ?? '' });
      await refreshBootstrap(false);
      setNotice(`Saved internal notes for ${enq.referenceId}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save notes.');
    } finally {
      setSavingNoteId('');
    }
  };

  const handleBulkStatus = async (status: EnquiryRecord['status']) => {
    if (!canEdit || selectedIds.length === 0) return;
    setBulkBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await bulkUpdateEnquiries({ action: 'status', ids: selectedIds, status });
      await refreshBootstrap(false);
      setSelectedIds([]);
      setNotice(`Updated ${res.affected} enquiries to "${status.replace('_', ' ')}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || !canEdit) return;
    setBulkBusy(true);
    setError('');
    setNotice('');
    try {
      if (confirmDelete.mode === 'single') {
        await deleteEnquiryRecord(confirmDelete.id);
        setSelectedIds((prev) => prev.filter((id) => id !== confirmDelete.id));
        setNotice(`Deleted enquiry ${confirmDelete.label}.`);
      } else {
        const res = await bulkUpdateEnquiries({ action: 'delete', ids: confirmDelete.ids });
        setSelectedIds([]);
        setNotice(`Deleted ${res.affected} enquiries.`);
      }
      await refreshBootstrap(false);
      setConfirmDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete enquiry.');
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <AdminShell
      title="Corporate Enquiries Inbox"
      subtitle="Review contact form submissions, manage bulk status updates, reply by email, save internal notes, and export to Excel."
      headerRight={
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Download Excel (.xlsx)'}
        </button>
      }
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ref, name, company, email, or service..."
            aria-label="Search enquiries"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-200 text-[13px]"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {(['all', 'new', 'in_review', 'resolved'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-[12px] font-semibold capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#E51B2A] text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {canEdit && filtered.length > 0 && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-white border border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
          <label className="inline-flex items-center gap-2 font-semibold text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
              aria-label="Select all visible enquiries"
            />
            <span className="tabular-nums">
              {selectedIds.length > 0
                ? `${selectedIds.length} selected`
                : `Select all (${filtered.length})`}
            </span>
          </label>
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus('in_review')}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 font-semibold text-neutral-700 cursor-pointer disabled:opacity-50"
              >
                Mark In Review
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus('resolved')}
                className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 font-semibold text-emerald-800 cursor-pointer disabled:opacity-50"
              >
                Mark Resolved
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setConfirmDelete({ mode: 'bulk', ids: selectedIds })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 font-semibold text-[#E51B2A] cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Selected
              </button>
            </div>
          )}
        </div>
      )}

      {/* Enquiries List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 py-16 text-center text-[13.5px] text-neutral-500">
          No enquiries match the selected filters yet.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((enq) => {
            const isSelected = selectedIds.includes(enq.id);
            const noteValue = noteDrafts[enq.id] ?? enq.notes ?? '';
            const noteDirty = noteValue !== (enq.notes || '');
            return (
              <div
                key={enq.id}
                className={`bg-white rounded-2xl border p-5 space-y-3 transition-colors ${
                  isSelected ? 'border-[#E51B2A]/50 bg-red-50/10' : 'border-neutral-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {canEdit && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(enq.id)}
                        aria-label={`Select enquiry ${enq.referenceId}`}
                        className="mt-1"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
                          {enq.referenceId}
                        </span>
                        <span className="text-[15px] font-bold text-neutral-900">
                          {enq.fullName} — {enq.companyName}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-neutral-500 mt-1">
                        {enq.corporateEmail} · {enq.phoneNumber || 'No phone'} ·{' '}
                        <strong className="text-neutral-700">{enq.interestedService}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={`mailto:${encodeURIComponent(enq.corporateEmail)}?subject=${encodeURIComponent(
                        `Re: ${enq.interestedService} (${enq.referenceId})`
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-neutral-400 text-[12px] font-semibold text-neutral-700"
                    >
                      <Mail className="w-3.5 h-3.5" /> Reply
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(enq.referenceId);
                        setCopiedRef(enq.id);
                        setTimeout(() => setCopiedRef(''), 1500);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-neutral-400 text-[12px] font-semibold text-neutral-700 cursor-pointer"
                    >
                      {copiedRef === enq.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedRef === enq.id ? 'Copied' : 'Ref'}
                    </button>
                    <select
                      disabled={!canEdit}
                      aria-label={`Status for ${enq.referenceId}`}
                      value={enq.status}
                      onChange={async (e) => {
                        setError('');
                        try {
                          await updateEnquiryRecord(enq.id, {
                            status: e.target.value as EnquiryRecord['status'],
                          });
                          await refreshBootstrap(false);
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : 'Failed to update enquiry status.'
                          );
                        }
                      }}
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[12.5px] font-semibold disabled:bg-neutral-50"
                    >
                      <option value="new">New</option>
                      <option value="in_review">In Review</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            mode: 'single',
                            id: enq.id,
                            label: enq.referenceId,
                          })
                        }
                        className="p-2 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 cursor-pointer"
                        aria-label={`Delete enquiry ${enq.referenceId}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[13.5px] text-neutral-700 bg-neutral-50 rounded-xl p-3.5 border border-neutral-100">
                  {enq.message}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={noteValue}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                    }
                    placeholder="Add internal follow-up notes..."
                    aria-label={`Internal notes for ${enq.referenceId}`}
                    className="flex-1 min-w-[200px] rounded-lg border border-neutral-200 px-3 py-1.5 text-[12.5px] disabled:bg-neutral-50"
                  />
                  {canEdit && (
                    <button
                      type="button"
                      disabled={savingNoteId === enq.id || !noteDirty}
                      onClick={() => void handleSaveNote(enq)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-[12px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingNoteId === enq.id ? 'Saving...' : 'Save Note'}
                    </button>
                  )}
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    {new Date(enq.submittedAtIso).toLocaleString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title={
          confirmDelete?.mode === 'bulk'
            ? `Delete ${confirmDelete.ids.length} selected enquiries?`
            : `Delete enquiry ${confirmDelete?.label || ''}?`
        }
        description="Deleted enquiries cannot be recovered unless you have exported an Excel or JSON backup."
        confirmLabel="Delete"
        busy={bulkBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </AdminShell>
  );
};
export default AdminEnquiriesPage;
