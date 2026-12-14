import React, { useState } from 'react';
import { Archive, Headphones, Plus, Star, Trash2, Upload } from 'lucide-react';
import { API_BASE, apiRequest, type AdminBook, type CategoryItem } from '../api/client';

interface Props {
  books: AdminBook[];
  categories: CategoryItem[];
  onRefresh: () => void;
}

export function CatalogManagerTab({ books, categories, onRefresh }: Props) {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState<number | null>(books[0]?.id ?? null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Create Book Form state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [narrator, setNarrator] = useState('AuraRead Studio');
  const [categoryId, setCategoryId] = useState<string>(String(categories[0]?.id ?? '1'));
  const [tags, setTags] = useState('audiobook,ebook');
  const [description, setDescription] = useState('');
  const [isFeatured, setIsFeatured] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [ebookFile, setEbookFile] = useState<File | null>(null);

  // Add Chapter Form state
  const [chNum, setChNum] = useState('1');
  const [chTitle, setChTitle] = useState('');
  const [chDuration, setChDuration] = useState('25');
  const [chText, setChText] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);

  const selectedBook = books.find((b) => b.id === selectedBookId) || books[0] || null;

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('title', title);
    fd.append('author', author);
    fd.append('narrator', narrator);
    if (categoryId) fd.append('category_id', categoryId);
    fd.append('tags', tags);
    fd.append('description', description);
    fd.append('is_featured', String(isFeatured));
    if (coverFile) fd.append('cover_file', coverFile);
    if (ebookFile) fd.append('ebook_file', ebookFile);

    const res = await apiRequest<{ id: number; title: string }>('/api/v1/admin/books', {
      method: 'POST',
      body: fd,
    });
    setStatusMsg(`Published "${res.title}" cleanly.`);
    setTitle('');
    setAuthor('');
    setDescription('');
    setCoverFile(null);
    setEbookFile(null);
    setShowCreate(false);
    setSelectedBookId(res.id);
    onRefresh();
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook) return;
    const fd = new FormData();
    fd.append('chapter_number', chNum);
    fd.append('title', chTitle);
    fd.append('content_text', chText);
    fd.append('duration_seconds', chDuration);
    if (audioFile) fd.append('audio_file', audioFile);

    await apiRequest(`/api/v1/admin/books/${selectedBook.id}/chapters`, {
      method: 'POST',
      body: fd,
    });
    setStatusMsg(`Added Chapter ${chNum} to "${selectedBook.title}".`);
    setChTitle('');
    setChText('');
    setAudioFile(null);
    onRefresh();
  };

  const toggleFlag = async (book: AdminBook, field: 'is_featured' | 'is_archived') => {
    await apiRequest(`/api/v1/admin/books/${book.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: !book[field] }),
    });
    onRefresh();
  };

  const deleteChapter = async (bookId: number, chId: number) => {
    await apiRequest(`/api/v1/admin/books/${bookId}/chapters/${chId}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-emerald-50">Book &amp; Audiobook Catalog</h2>
          <p className="text-xs text-slate-400">Upload EPUB/PDF text, cover images, and multi-chapter audio streams.</p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold px-4 py-2 text-xs cursor-pointer"
        >
          <Plus size={15} /> {showCreate ? 'Close Form' : 'Upload New Book'}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateBook} className="rounded-2xl border border-emerald-800/60 bg-[#0b1714] p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required placeholder="Book Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-sm" />
          <input required placeholder="Author" value={author} onChange={(e) => setAuthor(e.target.value)} className="rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-sm" />
          <input placeholder="Narrator" value={narrator} onChange={(e) => setNarrator(e.target.value)} className="rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-sm" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-sm">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input placeholder="Tags (comma-separated)" value={tags} onChange={(e) => setTags(e.target.value)} className="rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-sm" />
          <label className="flex items-center gap-2 text-xs text-emerald-200">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
            Feature on Mobile Home Carousel
          </label>
          <textarea required placeholder="Synopsis / Description" value={description} onChange={(e) => setDescription(e.target.value)} className="md:col-span-2 rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-sm h-20" />
          <label className="text-xs text-slate-300">
            Cover Image (.png/.jpg/.svg):
            <input type="file" accept="image/*" onChange={(e) => setCoverFile(e.target.files?.[0] || null)} className="block mt-1 text-xs" />
          </label>
          <label className="text-xs text-slate-300">
            E-Book File (.epub/.pdf/.txt):
            <input type="file" accept=".epub,.pdf,.txt" onChange={(e) => setEbookFile(e.target.files?.[0] || null)} className="block mt-1 text-xs" />
          </label>
          <div className="md:col-span-2">
            <button type="submit" className="rounded-xl bg-emerald-500 text-emerald-950 font-bold px-5 py-2 text-sm cursor-pointer">
              Publish Book Metadata
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {books.map((book) => (
            <div
              key={book.id}
              onClick={() => setSelectedBookId(book.id)}
              className={`rounded-2xl border p-4 cursor-pointer transition ${
                selectedBook?.id === book.id
                  ? 'border-emerald-500 bg-emerald-950/35'
                  : 'border-emerald-900/40 bg-[#0b1714] hover:border-emerald-700/70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {book.cover_url && (
                    <img src={`${API_BASE}${book.cover_url}`} alt={book.title} className="w-12 h-16 object-cover rounded-lg border border-emerald-900/60" />
                  )}
                  <div>
                    <h4 className="font-bold text-sm text-emerald-50">{book.title}</h4>
                    <p className="text-xs text-slate-400">{book.author} • {book.category_name}</p>
                    <p className="text-[11px] text-emerald-400 mt-1">
                      {book.chapters.length} chapters • {book.total_duration_seconds}s audio
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    title="Toggle Featured"
                    onClick={(ev) => { ev.stopPropagation(); toggleFlag(book, 'is_featured'); }}
                    className={`p-1.5 rounded-lg border text-xs cursor-pointer ${book.is_featured ? 'border-amber-500/60 text-amber-400 bg-amber-950/30' : 'border-slate-700 text-slate-400'}`}
                  >
                    <Star size={14} />
                  </button>
                  <button
                    title={book.is_archived ? 'Restore' : 'Archive'}
                    onClick={(ev) => { ev.stopPropagation(); toggleFlag(book, 'is_archived'); }}
                    className={`p-1.5 rounded-lg border text-xs cursor-pointer ${book.is_archived ? 'border-rose-500/60 text-rose-400 bg-rose-950/30' : 'border-slate-700 text-slate-400'}`}
                  >
                    <Archive size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6 space-y-5">
          {selectedBook ? (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-emerald-50">{selectedBook.title} — Chapters</h3>
                  <p className="text-xs text-slate-400">Narrator: {selectedBook.narrator}</p>
                </div>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {selectedBook.chapters.map((ch) => (
                  <div key={ch.id} className="rounded-xl border border-emerald-900/40 bg-[#07100d] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-200">
                        Ch {ch.chapter_number}: {ch.title} ({ch.duration_seconds}s)
                      </span>
                      <button onClick={() => deleteChapter(selectedBook.id, ch.id)} className="text-rose-400 hover:text-rose-300 cursor-pointer">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {ch.audio_url && (
                      <div className="flex items-center gap-2">
                        <Headphones size={13} className="text-emerald-400 shrink-0" />
                        <audio controls preload="none" className="w-full h-8" src={`${API_BASE}${ch.audio_url}`} />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddChapter} className="pt-4 border-t border-emerald-900/50 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Upload size={13} /> Add Chapter (Audio + E-Book Text)
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  <input required type="number" min={1} placeholder="Ch #" value={chNum} onChange={(e) => setChNum(e.target.value)} className="rounded-lg bg-[#07100d] border border-emerald-900/70 px-3 py-1.5 text-xs" />
                  <input required placeholder="Chapter Title" value={chTitle} onChange={(e) => setChTitle(e.target.value)} className="col-span-2 rounded-lg bg-[#07100d] border border-emerald-900/70 px-3 py-1.5 text-xs" />
                </div>
                <textarea required placeholder="Chapter reading text..." value={chText} onChange={(e) => setChText(e.target.value)} className="w-full rounded-lg bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-xs h-20" />
                <div className="flex flex-wrap items-center gap-3">
                  <input type="number" min={1} placeholder="Duration (sec)" value={chDuration} onChange={(e) => setChDuration(e.target.value)} className="w-28 rounded-lg bg-[#07100d] border border-emerald-900/70 px-3 py-1.5 text-xs" />
                  <input type="file" accept=".mp3,.m4b,.wav,audio/*" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} className="text-xs text-slate-300" />
                  <button type="submit" className="ml-auto rounded-lg bg-emerald-500 text-emerald-950 font-bold px-4 py-1.5 text-xs cursor-pointer">
                    Save Chapter
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="text-sm text-slate-400">Select a book to manage its chapters.</div>
          )}
        </div>
      </div>
    </div>
  );
}
