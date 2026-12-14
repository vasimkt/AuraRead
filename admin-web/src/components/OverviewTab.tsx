import { BookOpen, HardDrive, Headphones, Users } from 'lucide-react';
import type { AnalyticsData } from '../api/client';

export function OverviewTab({ analytics }: { analytics: AnalyticsData | null }) {
  if (!analytics) {
    return <div className="text-slate-400 text-sm">Loading analytics...</div>;
  }

  const maxListeners = Math.max(1, ...analytics.most_played_audiobooks.map((b) => b.listeners));
  const storageEntries = Object.entries(analytics.storage_breakdown_mb);
  const maxMb = Math.max(0.05, ...storageEntries.map(([, val]) => val));

  const kpis = [
    { label: 'Total Users', value: analytics.total_users, icon: Users, color: 'text-emerald-400' },
    { label: 'Active Readers/Listeners', value: analytics.active_readers, icon: Headphones, color: 'text-amber-400' },
    { label: 'Published Books', value: analytics.total_books, icon: BookOpen, color: 'text-sky-400' },
    { label: 'Media Storage (MB)', value: analytics.storage_total_mb.toFixed(2), icon: HardDrive, color: 'text-violet-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{k.label}</span>
                <Icon size={18} className={k.color} />
              </div>
              <div className="mt-3 text-3xl font-extrabold text-emerald-50">{k.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300 mb-4">
            Most-Played Audiobooks &amp; Sync Activity
          </h3>
          <div className="space-y-4">
            {analytics.most_played_audiobooks.map((book) => {
              const widthPct = Math.max(12, Math.round((book.listeners / maxListeners) * 100));
              return (
                <div key={book.book_id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-emerald-50">{book.title} — {book.author}</span>
                    <span className="text-emerald-400">{book.listeners} active • {book.seconds_played}s synced</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#060f0c] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300 mb-4">
            Storage Distribution ({analytics.total_chapters} Total Chapters)
          </h3>
          <div className="space-y-4">
            {storageEntries.map(([bucket, mb]) => {
              const widthPct = Math.max(6, Math.round((mb / maxMb) * 100));
              return (
                <div key={bucket}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold uppercase text-slate-300">{bucket}</span>
                    <span className="text-amber-300">{mb.toFixed(3)} MB</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#060f0c] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
