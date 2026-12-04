import React from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquarePlus,
  Users,
} from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { useAdminAuth } from '../../context/AdminAuthContext';

export const AdminOverviewPage: React.FC = () => {
  const { bootstrap } = useAdminAuth();
  const cms = bootstrap?.cms;
  const enquiries = bootstrap?.enquiries ?? [];

  const activeBrands = cms?.brands.filter((b) => b.isActive !== false).length ?? 0;
  const totalBrands = cms?.brands.length ?? 0;
  const publishedNews = cms?.news.filter((n) => n.isPublished !== false).length ?? 0;
  const totalNews = cms?.news.length ?? 0;
  const activeClients = cms?.clients.filter((c) => c.isActive !== false).length ?? 0;
  const feedbackCount = cms?.feedbacks.length ?? 0;
  const newEnquiries = enquiries.filter((e) => e.status === 'new').length;
  const seoCount = cms?.pageSeo.length ?? 0;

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
      sub: `${feedbackCount} client feedbacks`,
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
      sub: 'Indexed pages & metadata',
      icon: Globe,
      to: '/seo',
    },
  ];

  const quickActions = [
    { label: 'Edit Home & Page Heroes', icon: Globe, to: '/site-pages' },
    { label: 'Add / Manage Brands', icon: Layers, to: '/brands' },
    { label: 'Publish News Article', icon: FileText, to: '/news' },
    { label: 'Add Clients & Feedbacks', icon: MessageSquarePlus, to: '/clients' },
    { label: 'Upload Cloud Media', icon: ImageIcon, to: '/media' },
    { label: 'Manage CMS Users', icon: Users, to: '/users' },
  ];

  return (
    <AdminShell
      title="CMS Dashboard Overview"
      subtitle="Manage 360 Management website pages, brands, news journal, media, SEO, and client enquiries."
    >
      {/* 5 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.label}
              to={m.to}
              className="bg-white rounded-2xl border border-neutral-200/90 p-5 hover:border-[#E51B2A]/40 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-neutral-500">{m.label}</span>
                <span className="w-8 h-8 rounded-lg bg-red-50 text-[#E51B2A] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-neutral-900">{m.value}</p>
                <p className="mt-1 text-[11.5px] text-neutral-400">{m.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Recent Enquiries + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-bold text-neutral-900">Recent Enquiries</h2>
            <Link
              to="/enquiries"
              className="text-[12.5px] font-semibold text-[#E51B2A] hover:underline"
            >
              Manage All
            </Link>
          </div>
          {enquiries.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-neutral-400">
              No enquiries received yet. Submissions from the public contact form will appear here
              automatically.
            </div>
          ) : (
            <div className="space-y-3">
              {enquiries.slice(0, 5).map((enq) => (
                <Link
                  key={enq.id}
                  to="/enquiries"
                  className="block rounded-xl border border-neutral-100 hover:border-neutral-200 p-3.5 transition-colors bg-neutral-50/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13.5px] font-bold text-neutral-900 truncate">
                      {enq.fullName} · {enq.companyName}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase ${
                        enq.status === 'resolved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : enq.status === 'in_review'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-[#E51B2A]'
                      }`}
                    >
                      {enq.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[12px] text-neutral-500 truncate mt-0.5">
                    {enq.interestedService} — {enq.corporateEmail}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-6">
          <h2 className="text-[16px] font-bold text-neutral-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.label}
                  to={act.to}
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl border border-neutral-200 hover:border-[#E51B2A] hover:bg-red-50/30 transition-all text-[13px] font-semibold text-neutral-800"
                >
                  <Icon className="w-4 h-4 text-[#E51B2A] shrink-0" />
                  <span className="truncate">{act.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </AdminShell>
  );
};
export default AdminOverviewPage;
