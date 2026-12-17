import React, { useRef, useState } from 'react';
import {
  Check,
  DatabaseBackup,
  Download,
  KeyRound,
  Plus,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ConfirmModal } from '../../components/admin/ConfirmModal';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  changeOwnAdminPassword,
  createCmsUserAccount,
  deleteCmsUserAccount,
  downloadCmsBackupJson,
  importCmsBackupJson,
  updateCmsUserAccount,
} from '../../services/cmsAdminApi';
import type { CmsUserAccount } from '../../types/cms';
import { validateBackupPayload } from '../../utils/cmsAnalytics';

export const AdminUsersPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const users = bootstrap?.users ?? [];
  const isSuperAdmin = user?.role === 'super_admin';
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<CmsUserAccount['role']>('editor');
  const [saving, setSaving] = useState(false);

  // Own password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingOwnPass, setChangingOwnPass] = useState(false);

  // Super Admin password reset for another user
  const [resetTargetId, setResetTargetId] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');

  // Backup restore state
  const [pendingRestore, setPendingRestore] = useState<{
    raw: unknown;
    summary: string;
  } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<CmsUserAccount | null>(null);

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

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setChangingOwnPass(true);
    try {
      await changeOwnAdminPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refreshBootstrap(false);
      setNotice('Your password has been updated securely.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setChangingOwnPass(false);
    }
  };

  const handleResetUserPassword = async (acc: CmsUserAccount) => {
    if (resetNewPass.length < 8) {
      setError('Reset password must be at least 8 characters.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await updateCmsUserAccount(acc.id, { password: resetNewPass });
      setResetTargetId('');
      setResetNewPass('');
      setNotice(`Password reset for ${acc.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await deleteCmsUserAccount(deleteTarget.id);
      await refreshBootstrap(false);
      setNotice(`Removed user account ${deleteTarget.email}.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackupBusy(true);
    setError('');
    setNotice('');
    try {
      await downloadCmsBackupJson();
      setNotice('CMS JSON backup downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const check = validateBackupPayload(parsed);
      if (!check.ok) {
        setError(check.error);
        return;
      }
      const bCount = check.cms.brands?.length ?? 0;
      const nCount = check.cms.news?.length ?? 0;
      const cCount = check.cms.clients?.length ?? 0;
      const sCount = check.cms.pageSeo?.length ?? 0;
      setPendingRestore({
        raw: parsed,
        summary: `This backup contains ${bCount} brands, ${nCount} news articles, ${cCount} clients, and ${sCount} SEO routes. Restoring will replace current CMS content (user accounts and passwords are kept untouched).`,
      });
    } catch {
      setError('Selected file is not valid JSON.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setBackupBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await importCmsBackupJson(pendingRestore.raw);
      await refreshBootstrap(true);
      setPendingRestore(null);
      setNotice(
        `Backup restored: ${res.counts.brands} brands, ${res.counts.news} articles, ${res.counts.clients} clients, ${res.counts.pageSeo} SEO routes.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <AdminShell
      title="CMS Users, Security & Backups"
      subtitle="Manage Super Administrators, Content Editors, Viewers, account passwords, and full CMS JSON backups."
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

      {isSuperAdmin && (
        <form
          onSubmit={(e) => void handleCreateUser(e)}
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
              aria-label="New user full name"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@360management.lk"
              aria-label="New user email"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 chars)"
              aria-label="New user password"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <select
              value={role}
              aria-label="New user role"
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
              className="px-5 py-2 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create User Account'}
            </button>
          </div>
        </form>
      )}

      {/* User Directory */}
      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden mb-6">
        <div className="px-5 py-3.5 border-b border-neutral-100 flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-neutral-900 tabular-nums">
            Authorized Accounts ({users.length})
          </h2>
        </div>
        <div className="divide-y divide-neutral-100">
          {users.map((acc) => (
            <div key={acc.id} className="p-5 space-y-3 hover:bg-neutral-50/40">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-red-50 text-[#E51B2A] flex items-center justify-center font-bold text-[13px] shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[14.5px] font-bold text-neutral-900">{acc.fullName}</p>
                      {acc.isRootAdmin && (
                        <span className="px-2 py-0.5 rounded bg-neutral-900 text-white text-[10px] font-bold uppercase">
                          Root Admin
                        </span>
                      )}
                      {!acc.isActive && (
                        <span className="text-[10.5px] font-bold uppercase text-amber-600">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-neutral-500">{acc.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {acc.isRootAdmin || !isSuperAdmin ? (
                    <span className="text-[12px] font-semibold text-emerald-700 capitalize">
                      {acc.role.replace('_', ' ')}
                    </span>
                  ) : (
                    <>
                      <select
                        value={acc.role}
                        aria-label={`Role for ${acc.email}`}
                        onChange={async (e) => {
                          setError('');
                          try {
                            await updateCmsUserAccount(acc.id, {
                              role: e.target.value as CmsUserAccount['role'],
                            });
                            await refreshBootstrap(false);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Failed to update role.');
                          }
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
                            setError('');
                            try {
                              await updateCmsUserAccount(acc.id, { isActive: e.target.checked });
                              await refreshBootstrap(false);
                            } catch (err) {
                              setError(
                                err instanceof Error ? err.message : 'Failed to update status.'
                              );
                            }
                          }}
                        />
                        Active
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(resetTargetId === acc.id ? '' : acc.id);
                          setResetNewPass('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-[12px] font-semibold text-neutral-700 hover:border-neutral-400 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Reset Password
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete user ${acc.email}`}
                        onClick={() => setDeleteTarget(acc)}
                        className="p-1.5 rounded-lg border border-red-200 text-[#E51B2A] hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isSuperAdmin && resetTargetId === acc.id && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    minLength={8}
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    placeholder="Enter new password (min 8 chars)..."
                    aria-label={`New password for ${acc.email}`}
                    className="flex-1 min-w-[200px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-[12.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleResetUserPassword(acc)}
                    className="px-3.5 py-1.5 rounded-lg bg-neutral-900 text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Save Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTargetId('');
                      setResetNewPass('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 text-[12px] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Change My Password + Backup & Restore */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={(e) => void handleChangeOwnPassword(e)}
          className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4"
        >
          <div>
            <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#E51B2A]" />
              Change My Password
            </h2>
            <p className="text-[12px] text-neutral-500 mt-0.5">
              Update the password for your signed-in account ({user?.email}).
            </p>
          </div>
          <div className="space-y-3">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              aria-label="Current password"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 characters)"
              aria-label="New password"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              aria-label="Confirm new password"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingOwnPass}
              className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {changingOwnPass ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>

        {isSuperAdmin && (
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-bold text-neutral-900 flex items-center gap-2">
                <DatabaseBackup className="w-4 h-4 text-[#E51B2A]" />
                CMS Full Backup &amp; Safe Restore
              </h2>
              <p className="text-[12.5px] text-neutral-500 mt-1 leading-relaxed">
                Download a complete JSON snapshot of all site settings, brands, news articles,
                clients, feedbacks, SEO routes, and enquiries. Restoring a snapshot validates the
                schema first and never overwrites user accounts or passwords.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => void handleDownloadBackup()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                Export JSON Backup
              </button>
              <input
                ref={backupFileRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleSelectBackupFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => backupFileRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-300 bg-white hover:border-[#E51B2A] hover:text-[#E51B2A] text-neutral-800 text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-4 h-4" />
                Restore from JSON
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete user "${deleteTarget?.fullName || ''}"?`}
        description={`This revokes portal access for ${deleteTarget?.email || ''} immediately.`}
        confirmLabel="Delete User"
        busy={saving}
        onConfirm={handleConfirmDeleteUser}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={Boolean(pendingRestore)}
        title="Restore CMS Content from Backup?"
        description={pendingRestore?.summary || ''}
        confirmLabel="Restore Backup"
        tone="primary"
        busy={backupBusy}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </AdminShell>
  );
};
export default AdminUsersPage;
