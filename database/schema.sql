-- AuraRead Audiobook & E-Book Platform — MySQL 8.0 / MariaDB Schema
CREATE DATABASE IF NOT EXISTS auraread
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE auraread;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ROLE_USER', 'ROLE_ADMIN') NOT NULL DEFAULT 'ROLE_USER',
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  avatar_url VARCHAR(500) NULL,
  theme_pref ENUM('light', 'sepia', 'dark') NOT NULL DEFAULT 'dark',
  reader_font_size INT NOT NULL DEFAULT 18,
  reader_font_family VARCHAR(60) NOT NULL DEFAULT 'serif',
  reader_line_spacing DECIMAL(3, 2) NOT NULL DEFAULT 1.65,
  reset_code VARCHAR(32) NULL,
  reset_expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_jti VARCHAR(120) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(400) NULL,
  color_hex VARCHAR(16) NOT NULL DEFAULT '#10b981',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS featured_banners (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  subtitle VARCHAR(300) NOT NULL,
  category_id INT NULL,
  book_id INT NULL,
  image_url VARCHAR(500) NULL,
  accent_hex VARCHAR(16) NOT NULL DEFAULT '#059669',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_banner_cat FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(220) NOT NULL,
  slug VARCHAR(240) NOT NULL UNIQUE,
  author VARCHAR(160) NOT NULL,
  narrator VARCHAR(160) NOT NULL DEFAULT 'AuraRead Studio',
  category_id INT NULL,
  language VARCHAR(40) NOT NULL DEFAULT 'English',
  tags VARCHAR(300) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  cover_url VARCHAR(500) NULL,
  ebook_file_url VARCHAR(500) NULL,
  total_pages INT NOT NULL DEFAULT 1,
  total_duration_seconds INT NOT NULL DEFAULT 0,
  has_ebook TINYINT(1) NOT NULL DEFAULT 1,
  has_audiobook TINYINT(1) NOT NULL DEFAULT 1,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_trending TINYINT(1) NOT NULL DEFAULT 0,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_book_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS book_chapters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  chapter_number INT NOT NULL,
  title VARCHAR(220) NOT NULL,
  content_text LONGTEXT NOT NULL,
  ebook_anchor VARCHAR(120) NULL,
  audio_url VARCHAR(500) NULL,
  duration_seconds INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_book_chapter_num (book_id, chapter_number),
  CONSTRAINT fk_chapter_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_library (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  book_id INT NOT NULL,
  shelf_status ENUM('reading', 'completed', 'saved') NOT NULL DEFAULT 'saved',
  is_offline TINYINT(1) NOT NULL DEFAULT 0,
  added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_book (user_id, book_id),
  CONSTRAINT fk_lib_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_lib_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reading_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  book_id INT NOT NULL,
  chapter_id INT NULL,
  page_number INT NOT NULL DEFAULT 1,
  scroll_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  audio_position_seconds INT NOT NULL DEFAULT 0,
  last_mode ENUM('read', 'listen') NOT NULL DEFAULT 'read',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_prog_user_book (user_id, book_id),
  CONSTRAINT fk_prog_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_prog_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
  CONSTRAINT fk_prog_chapter FOREIGN KEY (chapter_id) REFERENCES book_chapters(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookmarks_notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  book_id INT NOT NULL,
  chapter_id INT NULL,
  kind ENUM('bookmark', 'highlight', 'note') NOT NULL DEFAULT 'bookmark',
  page_number INT NOT NULL DEFAULT 1,
  audio_timestamp_seconds INT NOT NULL DEFAULT 0,
  highlighted_text TEXT NULL,
  note_text TEXT NULL,
  color_hex VARCHAR(16) NOT NULL DEFAULT '#fbbf24',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bn_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bn_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
  CONSTRAINT fk_bn_chapter FOREIGN KEY (chapter_id) REFERENCES book_chapters(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  book_id INT NOT NULL,
  rating TINYINT NOT NULL,
  comment TEXT NOT NULL,
  is_hidden TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_user_book (user_id, book_id),
  CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  actor_user_id INT NULL,
  actor_email VARCHAR(190) NOT NULL DEFAULT 'system',
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(80) NOT NULL,
  target_id VARCHAR(80) NOT NULL DEFAULT '',
  details TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
