-- AuraRead Seed Data (Admin + Demo User + 5 Categories + 3 Public-Domain Books & Chapters)
USE auraread;

-- Default accounts:
-- Admin: admin@auraread.app / Admin@1234
-- User : reader@auraread.app / Reader@1234
INSERT IGNORE INTO users (id, email, full_name, password_hash, role, status, theme_pref, reader_font_size, reader_font_family, reader_line_spacing)
VALUES
  (1, 'admin@auraread.app', 'AuraRead Chief Curator', '$2b$12$MwoqfvDTdJBvNCgrSFPziuZj5BoQsaiDUCu.KXam5bl1HIdrVLDty', 'ROLE_ADMIN', 'active', 'dark', 18, 'serif', 1.65),
  (2, 'reader@auraread.app', 'Aarav Sharma', '$2b$12$VF88hIP9CjVqZ7fJzU7h6.F5dpiDhN.knmtx1tLlXmAniaBnOjGhK', 'ROLE_USER', 'active', 'sepia', 19, 'serif', 1.70);

INSERT IGNORE INTO categories (id, name, slug, description, color_hex, sort_order)
VALUES
  (1, 'Philosophy', 'philosophy', 'Timeless Stoic and classical works on clarity and virtue.', '#10b981', 1),
  (2, 'Classic Fiction', 'classic-fiction', 'Foundational novels and speculative imagination.', '#f59e0b', 2),
  (3, 'History & Strategy', 'history-strategy', 'Ancient treatises on leadership and statecraft.', '#38bdf8', 3),
  (4, 'Science & Tech', 'science-tech', 'Exploration, discovery, and scientific thought.', '#a78bfa', 4),
  (5, 'Self-Growth & Focus', 'self-growth', 'Mindfulness, habits, and deep reading practices.', '#fb7185', 5);

INSERT IGNORE INTO books (
  id, title, slug, author, narrator, category_id, language, tags, description,
  cover_url, ebook_file_url, total_pages, total_duration_seconds,
  has_ebook, has_audiobook, is_featured, is_trending, is_archived
)
VALUES
  (
    1,
    'Meditations',
    'meditations-marcus-aurelius',
    'Marcus Aurelius',
    'Julian Vance',
    1,
    'English',
    'stoicism,philosophy,mindfulness,classic',
    'Private reflections of Roman Emperor Marcus Aurelius on resilience, duty, inner calm, and mastering one''s own thoughts amid daily chaos.',
    '/api/v1/media/covers/meditations.svg',
    '/api/v1/media/ebooks/meditations.txt',
    12,
    54,
    1, 1, 1, 1, 0
  ),
  (
    2,
    'The Art of War',
    'the-art-of-war-sun-tzu',
    'Sun Tzu',
    'Meera Menon',
    3,
    'English',
    'strategy,leadership,philosophy,history',
    'An enduring 5th-century BC treatise on strategic thinking, situational awareness, discipline, and winning conflicts without unnecessary battle.',
    '/api/v1/media/covers/art_of_war.svg',
    '/api/v1/media/ebooks/art_of_war.txt',
    10,
    54,
    1, 1, 1, 1, 0
  ),
  (
    3,
    'The Time Machine',
    'the-time-machine-hg-wells',
    'H. G. Wells',
    'Arthur Pendelton',
    2,
    'English',
    'sci-fi,classic,time-travel,fiction',
    'The iconic Victorian science fiction novella following the Time Traveller across eons into a strange, serene yet haunting distant future.',
    '/api/v1/media/covers/time_machine.svg',
    '/api/v1/media/ebooks/time_machine.txt',
    14,
    54,
    1, 1, 1, 0, 0
  );

INSERT IGNORE INTO book_chapters (id, book_id, chapter_number, title, content_text, ebook_anchor, audio_url, duration_seconds)
VALUES
  (
    1, 1, 1, 'Book I — Debts and Lessons',
    'From my grandfather Verus I learned good morals and the government of my temper.\n\nFrom the reputation and remembrance of my father, modesty and a manly character.\n\nFrom my mother, piety and beneficence, and abstinence, not only from evil deeds, but even from evil thoughts; and further, simplicity in my way of living, far removed from the habits of the rich.\n\nWhen you wake up in the morning, tell yourself: The people I deal with today will be meddling, ungrateful, arrogant, dishonest, jealous, and surly. They are like this because they cannot distinguish good from evil.',
    'ch-1', '/api/v1/media/audio/meditations_ch1.wav', 18
  ),
  (
    2, 1, 2, 'Book II — On Morning Resolve',
    'Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.\n\nThink of yourself as dead. You have lived your life. Now take what''s left and live it properly. Look within. Within is the fountain of good, and it will ever bubble up, if you will ever dig.',
    'ch-2', '/api/v1/media/audio/meditations_ch2.wav', 18
  ),
  (
    3, 1, 3, 'Book IV — Retreat Into the Mind',
    'Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.\n\nNowhere either with more quiet or more freedom from trouble does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquility.',
    'ch-3', '/api/v1/media/audio/meditations_ch3.wav', 18
  ),
  (
    4, 2, 1, 'Chapter I — Laying Plans',
    'Sun Tzu said: The art of war is of vital importance to the State. It is a matter of life and death, a road either to safety or to ruin. Hence it is a subject of inquiry which can on no account be neglected.\n\nThe art of war, then, is governed by five constant factors, to be taken into account in one''s deliberations, when seeking to determine the conditions obtaining in the field: Moral Law, Heaven, Earth, The Commander, and Method and Discipline.',
    'ch-1', '/api/v1/media/audio/art_of_war_ch1.wav', 18
  ),
  (
    5, 2, 2, 'Chapter II — Waging War',
    'In the operations of war, where there are in the field a thousand swift chariots, as many heavy chariots, and a hundred thousand mail-clad soldiers, the expenditure at home and at the front will reach the total of a thousand ounces of silver per day.\n\nTherefore, just as water retains no constant shape, so in warfare there are no constant conditions. He who can modify his tactics in relation to his opponent and thereby succeed in winning may be called a heaven-born captain.',
    'ch-2', '/api/v1/media/audio/art_of_war_ch2.wav', 18
  ),
  (
    6, 2, 3, 'Chapter III — Attack by Stratagem',
    'Hence to fight and conquer in all your battles is not supreme excellence; supreme excellence consists in breaking the enemy''s resistance without fighting.\n\nIf you know the enemy and know yourself, you need not fear the result of a hundred battles. If you know yourself but not the enemy, for every victory gained you will also suffer a defeat.',
    'ch-3', '/api/v1/media/audio/art_of_war_ch3.wav', 18
  ),
  (
    7, 3, 1, 'Chapter I — Introduction',
    'The Time Traveller (for so it will be convenient to speak of him) was expounding a recondite matter to us. His pale grey eyes shone and twinkled, and his usually pale face was flushed and animated.\n\nClearly, he explained, any real body must have extension in four directions: it must have Length, Breadth, Thickness, and Duration. There is no difference between Time and any of the three dimensions of Space except that our consciousness moves along it.',
    'ch-1', '/api/v1/media/audio/time_machine_ch1.wav', 18
  ),
  (
    8, 3, 2, 'Chapter II — The Machine',
    'The thing the Time Traveller held in his hand was a glittering metallic framework, scarcely larger than a small clock, and very delicately made. There was ivory in it, and some transparent crystalline substance.\n\nHe pressed a little lever carefully, and the gleaming brass dial blurred like a mist before the eye—vanishing cleanly before our astonished gaze into another age.',
    'ch-2', '/api/v1/media/audio/time_machine_ch2.wav', 18
  ),
  (
    9, 3, 3, 'Chapter III — The World of 802,701',
    'I felt I was slipping swiftly down the vast slope of centuries. Sun and moon pulsed across the sky like shimmering ribbons of gold and silver until my brake slowed the machine beside an ancient marble sphinx in a sunlit garden.',
    'ch-3', '/api/v1/media/audio/time_machine_ch3.wav', 18
  );

INSERT IGNORE INTO featured_banners (id, title, subtitle, category_id, book_id, accent_hex, is_active, sort_order)
VALUES
  (1, 'Whispersync Classics', 'Read on the subway, switch seamlessly to audio on your walk.', 1, 1, '#10b981', 1, 1),
  (2, 'Masters of Strategy & Imagination', 'Explore Sun Tzu and H. G. Wells in crystal-clear audio.', 3, 2, '#f59e0b', 1, 2);

INSERT IGNORE INTO user_library (id, user_id, book_id, shelf_status, is_offline)
VALUES
  (1, 2, 1, 'reading', 1),
  (2, 2, 2, 'saved', 0);

INSERT IGNORE INTO reading_progress (id, user_id, book_id, chapter_id, page_number, scroll_percentage, audio_position_seconds, last_mode)
VALUES
  (1, 2, 1, 2, 4, 42.50, 9, 'listen');

INSERT IGNORE INTO bookmarks_notes (id, user_id, book_id, chapter_id, kind, page_number, audio_timestamp_seconds, highlighted_text, note_text, color_hex)
VALUES
  (1, 2, 1, 2, 'highlight', 4, 9, 'Within is the fountain of good, and it will ever bubble up, if you will ever dig.', 'Great reminder for deep focus mornings.', '#34d399');

INSERT IGNORE INTO reviews (id, user_id, book_id, rating, comment, is_hidden)
VALUES
  (1, 2, 1, 5, 'Seamless transition between sepia reading mode and audio chapters!', 0),
  (2, 2, 2, 5, 'Crisp narration pacing and clean chapter breakdown.', 0);
