import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquarePlus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  downloadCmsBackupJson,
  downloadEnquiriesExcelFile,
} from '../../services/cmsAdminApi';
import { computeCmsHealthChecks } from '../../utils/cmsAnalytics';

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const AdminOverviewPage: React.FC = () => {
  const { user, bootstrap } = useAdminAuth();
  const cms = bootstrap?.cms;
  const enquiries = bootstrap?.enquiries ?? [];
  const auditLogs = bootstrap?.auditLogs ?? [];
  const [exportNotice, setExportNotice] = useState('');
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);

  const activeBrands = cms?.brands.filter((b) => b.isActive !== false).length ?? 0;
  const totalBrands = cms?.brands.length ?? 0;
  const publishedNews = cms?.news.filter((n) => n.isPublished !== false).length ?? 0;
  const totalNews = cms?.news.length ?? 0;
  const activeClients = cms?.clients.filter((c) => c.isActive !== false).length ?? 0;
  const feedbackCount = cms?.feedbacks.length ?? 0;
  const newEnquiries = enquiries.filter((e) => e.status === 'new').length;
  const seoCount = cms?.pageSeo.length ?? 0;

  const healthChecks = useMemo(() => {
    if (!cms) return [];
    return computeCmsHealthChecks(cms, enquiries);
  }, [cms, enquiries]);

  const metrics = [
    {
      label: 'Active Brands',
      value: activeBrands,
      sub: `${totalBrands} total configured`,
      icon: Layers,
      to: '/brands',
    },
    {
      label: 'Published News',
      value: publishedNews,
      sub: `${totalNews} total articles`,
      icon: FileText,
      to: '/news',
    },
    {
      label: 'Client Partners',
      value: activeClients,
      sub: `${feedbackCount} verified feedbacks`,
      icon: Building2,
      to: '/clients',
    },
    {
      label: 'Corporate Enquiries',
      value: enquiries.length,
      sub: `${newEnquiries} awaiting response`,
      icon: Mail,
      to: '/enquiries',
    },
    {
      label: 'SEO Route Profiles',
      value: seoCount,
      sub: `${bootstrap?.media.length ?? 0} media assets`,
      icon: Globe,
      to: '/seo',
    },
  ];

  const quickActions = [
    { label: 'Site & Page Heroes', icon: Globe, to: '/site-pages' },
    { label: 'Brands & Showcase', icon: Layers, to: '/brands' },
    { label: 'Write News Article', icon: FileText, to: '/news' },
    { label: 'Clients & Testimonials', icon: MessageSquarePlus, to: '/clients' },
    { label: 'Upload Cloud Media', icon: ImageIcon, to: '/media' },
    { label: 'Users, Roles & Backups', icon: Users, to: '/users' },
  ];

  const handleBackupDownload = async () => {
    setExporting(true);
    setExportError('');
    setExportNotice('');
    try {
      await downloadCmsBackupJson();
      setExportNotice('Full CMS JSON backup downloaded.');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Backup export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleExcelDownload = async () => {
    setExporting(true);
    setExportError('');
    setExportNotice('');
    try {
      await downloadEnquiriesExcelFile();
      setExportNotice('Enquiries Excel spreadsheet downloaded.');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminShell
      title="CMS Dashboard Overview"
      subtitle="Monitor content completeness, recent enquiries, audit activity, and quick publishing tools."
    >
      {exportNotice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium">
          {exportNotice}
        </div>
      )}
      {exportError && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
          {exportError}
        </div>
      )}

      {/* 5 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <a
              key={m.label}
              href={m.to}
              className="bg-white rounded-2xl border border-neutral-200/90 p-5 hover:border-[#E51B2A]/40 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-neutral-500">{m.label}</span>
                <span className="w-8 h-8 rounded-lg bg-red-50 text-[#E51B2A] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-neutral-900 tabular-nums">{m.value}</p>
                <p className="mt-1 text-[11.5px] text-neutral-500">{m.sub}</p>
              </div>
            </a>
          );
        })}
      </div>

      {/* Content & SEO Health Checklist + Quick Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E51B2A]" />
                Content & SEO Health Checklist
              </h2>
              <p className="text-[12px] text-neutral-500 mt-0.5">
                Live checks across active brands, client logos, drafts, SEO routes, and enquiries.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {healthChecks.map((item) => {
              const Icon =
                item.severity === 'critical'
                  ? AlertCircle
                  : item.severity === 'warning'
                    ? AlertTriangle
                    : CheckCircle2;
              const toneClasses =
                item.severity === 'critical'
                  ? 'border-red-200 bg-red-50/50 text-red-900'
                  : item.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50/40 text-amber-950'
                    : 'border-emerald-200 bg-emerald-50/50 text-emerald-950';
              const iconTone =
                item.severity === 'critical'
                  ? 'text-[#E51B2A]'
                  : item.severity === 'warning'
                    ? 'text-amber-600'
                    : 'text-emerald-600';

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${toneClasses}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconTone}`} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold leading-snug">{item.title}</p>
                      <p className="text-[12px] opacity-80 mt-0.5">{item.detail}</p>
                    </div>
                  </div>
                  <a
                    href={item.targetPath}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-neutral-200 hover:border-neutral-300 text-[12px] font-semibold text-neutral-800"
                  >
                    {item.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-[16px] font-bold text-neutral-900 mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <a
                    key={act.label}
                    href={act.to}
                    className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl border border-neutral-200 hover:border-[#E51B2A] hover:bg-red-50/30 transition-all text-[12.5px] font-semibold text-neutral-800"
                  >
                    <Icon className="w-4 h-4 text-[#E51B2A] shrink-0" />
                    <span className="truncate">{act.label}</span>
                  </a>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 space-y-2.5">
            <p className="text-[11.5px] font-bold uppercase tracking-wider text-neutral-500">
              Data Exports & Backups
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExcelDownload()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-[12px] font-semibold text-neutral-800 cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                Enquiries (.xlsx)
              </button>
              {user?.role === 'super_admin' && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleBackupDownload()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Full Backup (.json)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Enquiries + Recent Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-bold text-neutral-900">Recent Enquiries</h2>
            <a
              href="/enquiries"
              className="text-[12.5px] font-semibold text-[#E51B2A] hover:underline"
            >
              Manage All
            </a>
          </div>
          {enquiries.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-neutral-400">
              No enquiries received yet. Submissions from the public contact form will appear here
              automatically.
            </div>
          ) : (
            <div className="space-y-2.5">
              {enquiries.slice(0, 5).map((enq) => (
                <a
                  key={enq.id}
                  href={`/enquiries?q=${encodeURIComponent(enq.referenceId)}`}
                  className="block rounded-xl border border-neutral-100 hover:border-neutral-200 p-3.5 transition-colors bg-neutral-50/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13.5px] font-bold text-neutral-900 truncate">
                      {enq.fullName} · {enq.companyName}
                    </p>
                    <span
                      className={`text-[11px] font-bold uppercase shrink-0 ${
                        enq.status === 'resolved'
                          ? 'text-emerald-700'
                          : enq.status === 'in_review'
                            ? 'text-amber-700'
                            : 'text-[#E51B2A]'
                      }`}
                    >
                      {enq.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[12px] text-neutral-500 truncate mt-0.5">
                    {enq.interestedService} · {enq.corporateEmail}
                  </p>
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-neutral-500" />
              Recent CMS Activity
            </h2>
            <span className="text-[11.5px] text-neutral-400 tabular-nums">
              {auditLogs.length} logged
            </span>
          </div>
          {auditLogs.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-neutral-400">
              Changes made to pages, brands, articles, SEO, media, or users will appear here with
              timestamp and author.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {auditLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-neutral-100 bg-neutral-50/50 px-3.5 py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-neutral-900 leading-snug">
                      {log.summary}
                    </p>
                    <p className="text-[11.5px] text-neutral-500 mt-0.5 truncate">
                      {log.actorName} ({log.actorEmail}) ·{' '}
                      <span className="uppercase font-semibold">{log.module}</span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-neutral-400 tabular-nums">
                    {formatRelativeTime(log.timestampIso)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
};
export default AdminOverviewPage;
