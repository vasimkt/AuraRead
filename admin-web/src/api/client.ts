export const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  role: string;
  status: 'active' | 'suspended';
  created_at?: string;
}

export interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  color_hex: string;
  sort_order: number;
}

export interface BannerItem {
  id: number;
  title: string;
  subtitle: string;
  category_id: number | null;
  book_id: number | null;
  accent_hex: string;
  is_active: boolean;
}

export interface ChapterItem {
  id: number;
  chapter_number: number;
  title: string;
  audio_url: string | null;
  duration_seconds: number;
  content_text: string;
}

export interface AdminBook {
  id: number;
  title: string;
  author: string;
  narrator: string;
  category_id: number | null;
  category_name: string;
  language: string;
  tags: string;
  description: string;
  cover_url: string | null;
  ebook_file_url: string | null;
  total_pages: number;
  total_duration_seconds: number;
  has_ebook: boolean;
  has_audiobook: boolean;
  is_featured: boolean;
  is_trending: boolean;
  is_archived: boolean;
  chapters: ChapterItem[];
}

export interface AnalyticsData {
  total_users: number;
  active_readers: number;
  total_books: number;
  total_chapters: number;
  storage_total_mb: number;
  storage_breakdown_mb: Record<string, number>;
  most_played_audiobooks: Array<{
    book_id: number;
    title: string;
    author: string;
    total_duration_seconds: number;
    listeners: number;
    seconds_played: number;
  }>;
}

export interface ReviewAdminItem {
  id: number;
  book_id: number;
  book_title: string;
  user_email: string;
  user_name: string;
  rating: number;
  comment: string;
  is_hidden: boolean;
  created_at?: string;
}

export interface AuditLogItem {
  id: number;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string | null;
  created_at?: string;
}

function getToken(): string | null {
  return localStorage.getItem('auraread_admin_token');
}

export function clearSession(): void {
  localStorage.removeItem('auraread_admin_token');
  localStorage.removeItem('auraread_admin_user');
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.detail || `Request failed (${res.status})`);
  }
  return res.json();
}
