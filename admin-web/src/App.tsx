import { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookCopy, Layers, LogOut, Shield } from 'lucide-react';
import {
  apiRequest,
  clearSession,
  type AdminBook,
  type AdminUser,
  type AnalyticsData,
  type AuditLogItem,
  type BannerItem,
  type CategoryItem,
  type ReviewAdminItem,
} from './api/client';
import { LoginView } from './components/LoginView';
import { OverviewTab } from './components/OverviewTab';
import { CatalogManagerTab } from './components/CatalogManagerTab';
import { CollectionsTab } from './components/CollectionsTab';
import { ModerationTab } from './components/ModerationTab';

type TabKey = 'overview' | 'catalog' | 'collections' | 'moderation';

export function App() {
  const [admin, setAdmin] = useState<AdminUser | null>(() => {
    const raw = localStorage.getItem('auraread_admin_user');
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  });
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [books, setBooks] = useState<AdminBook[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reviews, setReviews] = useState<ReviewAdminItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const loadAll = useCallback(async () => {
    if (!admin) return;
    try {
      const [an, bk, cats, bans, us, rv, lg] = await Promise.all([
        apiRequest<AnalyticsData>('/api/v1/admin/analytics'),
        apiRequest<AdminBook[]>('/api/v1/admin/books'),
        apiRequest<CategoryItem[]>('/api/v1/categories'),
        apiRequest<BannerItem[]>('/api/v1/admin/banners'),
        apiRequest<AdminUser[]>('/api/v1/admin/users'),
        apiRequest<ReviewAdminItem[]>('/api/v1/admin/reviews'),
        apiRequest<AuditLogItem[]>('/api/v1/admin/audit-logs'),
      ]);
      setAnalytics(an);
      setBooks(bk);
      setCategories(cats);
      setBanners(bans);
      setUsers(us);
      setReviews(rv);
      setAuditLogs(lg);
    } catch {
      clearSession();
      setAdmin(null);
    }
  }, [admin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!admin) {
    return <LoginView onSuccess={(u) => setAdmin(u)} />;
  }

  const navItems: Array<{ key: TabKey; label: string; icon: typeof BarChart3 }> = [
    { key: 'overview', label: 'Analytics Overview', icon: BarChart3 },
    { key: 'catalog', label: 'Books & Chapters', icon: BookCopy },
    { key: 'collections', label: 'Categories & Banners', icon: Layers },
    { key: 'moderation', label: 'Users, Reviews & Audit', icon: Shield },
  ];

  return (
    <div className="min-h-screen flex bg-[#060d0b] text-emerald-50">
      <aside className="w-64 border-r border-emerald-900/50 bg-[#08120f] p-5 flex flex-col">
        <div className="mb-8">
          <div className="text-lg font-extrabold tracking-tight text-emerald-400">AuraRead Studio</div>
          <div className="text-[11px] text-slate-400">Publishing &amp; Analytics Admin</div>
        </div>
        <nav className="space-y-1.5 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-200'
                    : 'text-slate-400 hover:bg-white/5 hover:text-emerald-100'
                }`}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-emerald-900/40 space-y-2">
          <div className="text-xs font-semibold text-emerald-200">{admin.full_name}</div>
          <div className="text-[11px] text-slate-400 truncate">{admin.email}</div>
          <button
            onClick={() => { clearSession(); setAdmin(null); }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-900/60 py-2 text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        {activeTab === 'overview' && <OverviewTab analytics={analytics} />}
        {activeTab === 'catalog' && <CatalogManagerTab books={books} categories={categories} onRefresh={loadAll} />}
        {activeTab === 'collections' && <CollectionsTab categories={categories} banners={banners} books={books} onRefresh={loadAll} />}
        {activeTab === 'moderation' && <ModerationTab users={users} reviews={reviews} auditLogs={auditLogs} onRefresh={loadAll} />}
      </main>
    </div>
  );
}

export default App;
