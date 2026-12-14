import { Eye, EyeOff, ShieldAlert, UserCheck } from 'lucide-react';
import { apiRequest, type AdminUser, type AuditLogItem, type ReviewAdminItem } from '../api/client';

interface Props {
  users: AdminUser[];
  reviews: ReviewAdminItem[];
  auditLogs: AuditLogItem[];
  onRefresh: () => void;
}

export function ModerationTab({ users, reviews, auditLogs, onRefresh }: Props) {
  const toggleUserStatus = async (u: AdminUser) => {
    const next = u.status === 'active' ? 'suspended' : 'active';
    await apiRequest(`/api/v1/admin/users/${u.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    onRefresh();
  };

  const toggleReviewHidden = async (r: ReviewAdminItem) => {
    await apiRequest(`/api/v1/admin/reviews/${r.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_hidden: !r.is_hidden }),
    });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6 space-y-3">
          <h3 className="font-bold text-emerald-50">Registered Readers &amp; Admins</h3>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-xl border border-emerald-900/40 bg-[#07100d] px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-bold text-emerald-100">
                    {u.full_name} <span className="text-[10px] text-emerald-400">({u.role})</span>
                  </div>
                  <div className="text-[11px] text-slate-400">{u.email}</div>
                </div>
                {u.role !== 'ROLE_ADMIN' && (
                  <button
                    onClick={() => toggleUserStatus(u)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      u.status === 'active' ? 'bg-rose-950/60 text-rose-300 border border-rose-500/40' : 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {u.status === 'active' ? <ShieldAlert size={12} /> : <UserCheck size={12} />}
                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6 space-y-3">
          <h3 className="font-bold text-emerald-50">Review &amp; Rating Moderation</h3>
          <div className="space-y-2">
            {reviews.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-emerald-900/40 bg-[#07100d] px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-bold text-emerald-100">
                    {r.book_title} • {'★'.repeat(r.rating)}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{r.comment}</p>
                  <span className="text-[10px] text-slate-500">By {r.user_name} ({r.user_email})</span>
                </div>
                <button
                  onClick={() => toggleReviewHidden(r)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 cursor-pointer shrink-0"
                >
                  {r.is_hidden ? <Eye size={12} /> : <EyeOff size={12} />}
                  {r.is_hidden ? 'Restore' : 'Hide'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6 space-y-3">
        <h3 className="font-bold text-emerald-50">Security &amp; Publishing Audit Trail</h3>
        <div className="max-h-56 overflow-y-auto space-y-1.5 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex justify-between border-b border-emerald-950/60 py-1.5 text-slate-300">
              <span>
                <span className="font-bold text-emerald-400">{log.action}</span> • {log.actor_email} — {log.details}
              </span>
              <span className="text-slate-500">{log.created_at?.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
