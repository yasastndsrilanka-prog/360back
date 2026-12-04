import React, { useState } from 'react';
import { Check, Plus, Shield, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  createCmsUserAccount,
  deleteCmsUserAccount,
  updateCmsUserAccount,
} from '../../services/cmsAdminApi';
import type { CmsUserAccount } from '../../types/cms';

export const AdminUsersPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const users = bootstrap?.users ?? [];
  const isSuperAdmin = user?.role === 'super_admin';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<CmsUserAccount['role']>('editor');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await createCmsUserAccount({ fullName, email, password, role });
      await refreshBootstrap(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setNotice('New CMS user created successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create CMS user.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="CMS Users & Role Permissions"
      subtitle="Manage Super Administrators, Content Editors, and Read-Only Viewers for the 360 Management Backend Portal."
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

      {isSuperAdmin && (
        <form
          onSubmit={handleCreateUser}
          className="bg-white rounded-2xl border border-neutral-200 p-6 mb-6 space-y-4"
        >
          <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#E51B2A]" />
            Create CMS User Account
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@360management.lk"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 chars)"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as CmsUserAccount['role'])}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            >
              <option value="editor">Content Editor</option>
              <option value="viewer">Read-Only Viewer</option>
              <option value="super_admin">Super Administrator</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13px] font-semibold cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create User Account'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="divide-y divide-neutral-100">
          {users.map((acc) => (
            <div
              key={acc.id}
              className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-neutral-50/50"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-red-50 text-[#E51B2A] flex items-center justify-center font-bold text-[13px]">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[14.5px] font-bold text-neutral-900">{acc.fullName}</p>
                    {acc.isRootAdmin && (
                      <span className="px-2 py-0.5 rounded-full bg-neutral-900 text-white text-[10px] font-bold uppercase">
                        Root Admin
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] text-neutral-500">{acc.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {acc.isRootAdmin || !isSuperAdmin ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[12px] font-semibold capitalize">
                    {acc.role.replace('_', ' ')}
                  </span>
                ) : (
                  <>
                    <select
                      value={acc.role}
                      onChange={async (e) => {
                        await updateCmsUserAccount(acc.id, {
                          role: e.target.value as CmsUserAccount['role'],
                        });
                        await refreshBootstrap(false);
                      }}
                      className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12px] font-semibold"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-[12px] font-medium">
                      <input
                        type="checkbox"
                        checked={acc.isActive}
                        onChange={async (e) => {
                          await updateCmsUserAccount(acc.id, { isActive: e.target.checked });
                          await refreshBootstrap(false);
                        }}
                      />
                      Active
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCmsUserAccount(acc.id);
                        await refreshBootstrap(false);
                      }}
                      className="p-1.5 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
};
export default AdminUsersPage;
