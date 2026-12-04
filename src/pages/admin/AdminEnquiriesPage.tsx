import React, { useMemo, useState } from 'react';
import { Check, Download, Search, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  deleteEnquiryRecord,
  downloadEnquiriesExcelFile,
  updateEnquiryRecord,
} from '../../services/cmsAdminApi';
import type { EnquiryRecord } from '../../types/cms';

export const AdminEnquiriesPage: React.FC = () => {
  const { bootstrap, refreshBootstrap } = useAdminAuth();
  const enquiries = bootstrap?.enquiries ?? [];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryRecord['status']>('all');
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (
        q &&
        !e.fullName.toLowerCase().includes(q) &&
        !e.companyName.toLowerCase().includes(q) &&
        !e.corporateEmail.toLowerCase().includes(q) &&
        !e.interestedService.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enquiries, search, statusFilter]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadEnquiriesExcelFile();
      setNotice('Excel file exported successfully.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminShell
      title="Corporate Enquiries Inbox"
      subtitle="Review contact form submissions, update follow-up status and internal notes, and export reports to Excel."
      headerRight={
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[13px] font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Download Excel (.xlsx)'}
        </button>
      }
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4" /> {notice}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, company, email, or service..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-200 text-[13px]"
          />
        </div>
        <div className="flex items-center gap-2">
          {(['all', 'new', 'in_review', 'resolved'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold capitalize cursor-pointer ${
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

      {/* Enquiries List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 py-16 text-center text-[13.5px] text-neutral-500">
          No enquiries match the selected filters yet.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((enq) => (
            <div
              key={enq.id}
              className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
                      {enq.referenceId}
                    </span>
                    <span className="text-[15px] font-bold text-neutral-900">
                      {enq.fullName} — {enq.companyName}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-neutral-500 mt-1">
                    {enq.corporateEmail} · {enq.phoneNumber || 'No phone'} ·{' '}
                    <strong>{enq.interestedService}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={enq.status}
                    onChange={async (e) => {
                      await updateEnquiryRecord(enq.id, {
                        status: e.target.value as EnquiryRecord['status'],
                      });
                      await refreshBootstrap(false);
                    }}
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[12.5px] font-semibold"
                  >
                    <option value="new">New</option>
                    <option value="in_review">In Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteEnquiryRecord(enq.id);
                      await refreshBootstrap(false);
                    }}
                    className="p-2 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 cursor-pointer"
                    aria-label="Delete enquiry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-[13.5px] text-neutral-700 bg-neutral-50 rounded-xl p-3.5 border border-neutral-100">
                {enq.message}
              </p>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  defaultValue={enq.notes}
                  onBlur={async (e) => {
                    if (e.target.value !== enq.notes) {
                      await updateEnquiryRecord(enq.id, { notes: e.target.value });
                      await refreshBootstrap(false);
                    }
                  }}
                  placeholder="Add internal follow-up notes (auto-saves on blur)..."
                  className="flex-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-[12.5px]"
                />
                <span className="text-[11px] text-neutral-400">
                  {new Date(enq.submittedAtIso).toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
};
export default AdminEnquiriesPage;
