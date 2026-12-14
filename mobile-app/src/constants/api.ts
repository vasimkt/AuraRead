import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export const FALLBACK_LAN_URL = 'http://192.168.1.18:8000';

export function getDefaultApiBase(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  if (Device.isDevice && hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:8000`;
    }
  }

  if (Platform.OS === 'android' && !Device.isDevice) {
    return 'http://10.0.2.2:8000';
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:8000`;
  }

  return Device.isDevice ? FALLBACK_LAN_URL : 'http://localhost:8000';
}

export type ReaderTheme = 'light' | 'sepia' | 'dark';
export type FontFamilyKey = 'serif' | 'sans' | 'mono';

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  role: string;
  status: string;
  avatar_url?: string | null;
  theme_pref: ReaderTheme;
  reader_font_size: number;
  reader_font_family: FontFamilyKey;
  reader_line_spacing: number;
}

export interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  color_hex: string;
}

export interface BannerItem {
  id: number;
  title: string;
  subtitle: string;
  book_id: number | null;
  accent_hex: string;
}

export interface ChapterItem {
  id: number;
  chapter_number: number;
  title: string;
  content_text: string;
  ebook_anchor?: string | null;
  audio_url?: string | null;
  duration_seconds: number;
}

export interface ReviewItem {
  id: number;
  user_id: number;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at?: string;
}

export interface ProgressItem {
  chapter_id: number | null;
  page_number: number;
  scroll_percentage: number;
  audio_position_seconds: number;
  last_mode: 'read' | 'listen';
}

export interface BookSummary {
  id: number;
  title: string;
  author: string;
  narrator: string;
  category_id: number | null;
  category_name: string;
  category_color: string;
  language: string;
  tags: string[];
  description: string;
  cover_url: string | null;
  total_pages: number;
  total_duration_seconds: number;
  has_ebook: boolean;
  has_audiobook: boolean;
  is_featured: boolean;
  is_trending: boolean;
  average_rating: number;
  review_count: number;
  chapter_count: number;
}

export interface BookDetail extends BookSummary {
  chapters: ChapterItem[];
  reviews: ReviewItem[];
  progress: ProgressItem | null;
  library: { shelf_status: 'reading' | 'completed' | 'saved'; is_offline: boolean } | null;
}

export interface LibraryEntry {
  book_id: number;
  title: string;
  author: string;
  narrator: string;
  cover_url: string | null;
  category_name: string;
  total_duration_seconds: number;
  has_ebook: boolean;
  has_audiobook: boolean;
  shelf_status: 'reading' | 'completed' | 'saved';
  is_offline: boolean;
  progress: ProgressItem;
}

export interface BookmarkNoteItem {
  id: number;
  book_id: number;
  chapter_id: number | null;
  kind: 'bookmark' | 'highlight' | 'note';
  page_number: number;
  audio_timestamp_seconds: number;
  highlighted_text?: string | null;
  note_text?: string | null;
  color_hex: string;
}
