import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Download,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Layout, Breadcrumbs } from '../components/Layout';
import { CaptionSegment } from '../types/caption';
import {
  buildWordsForSegment,
  downloadTextFile,
  exportToSRT,
  exportToTXT,
  exportToVTT,
  formatTimecode,
  generateId,
  parseSubtitleFile,
} from '../lib/subtitles';
import { usePageSEO } from '../lib/seo';

export const SrtEditorPage: React.FC = () => {
  usePageSEO({
    title: 'Free Online SRT & VTT Subtitle Editor | I Love Captions',
    description:
      'Import, edit, bulk time-shift, find-and-replace, validate, and convert SRT and WebVTT subtitle files privately in your browser with zero uploads.',
    path: '/srt-editor',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'SRT & VTT Editor', path: '/srt-editor' },
    ],
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [filename, setFilename] = useState('subtitles');
  const [segments, setSegments] = useState<CaptionSegment[]>([]);
  const [rawPaste, setRawPaste] = useState('');
  const [shiftSeconds, setShiftSeconds] = useState('0.5');
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const overlapCount = useMemo(() => {
    let count = 0;
    for (let i = 1; i < segments.length; i++) {
      if (segments[i].start < segments[i - 1].end) count++;
    }
    return count;
  }, [segments]);

  const handleImportFile = async (file: File | undefined | null) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseSubtitleFile(text);
    if (parsed.length === 0) {
      setStatusMessage('No valid SRT or VTT cues found in that file.');
      return;
    }
    setFilename(file.name.replace(/\.[^/.]+$/, '') || 'subtitles');
    setSegments(parsed);
    setStatusMessage(`Loaded ${parsed.length} subtitle cues from ${file.name}.`);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleParsePasted = () => {
    const parsed = parseSubtitleFile(rawPaste);
    if (parsed.length === 0) {
      setStatusMessage('Could not parse subtitle timestamps. Ensure cues use "00:00:01,000 --> 00:00:03,500".');
      return;
    }
    setSegments(parsed);
    setRawPaste('');
    setStatusMessage(`Parsed ${parsed.length} subtitle cues from pasted text.`);
  };

  const handleAddCue = () => {
    const last = segments[segments.length - 1];
    const start = last ? Number((last.end + 0.2).toFixed(2)) : 0;
    const end = Number((start + 2.5).toFixed(2));
    const text = 'Enter subtitle line here';
    setSegments((prev) => [
      ...prev,
      {
        id: generateId('srt'),
        start,
        end,
        text,
        words: buildWordsForSegment(text, start, end),
      },
    ]);
  };

  const handleBulkShift = (direction: 1 | -1) => {
    const delta = (Number(shiftSeconds) || 0) * direction;
    if (delta === 0 || segments.length === 0) return;
    setSegments((prev) =>
      prev.map((seg) => {
        const nextStart = Math.max(0, Number((seg.start + delta).toFixed(3)));
        const nextEnd = Math.max(nextStart + 0.1, Number((seg.end + delta).toFixed(3)));
        return {
          ...seg,
          start: nextStart,
          end: nextEnd,
          words: buildWordsForSegment(seg.text, nextStart, nextEnd, seg.words),
        };
      })
    );
    setStatusMessage(`Shifted all ${segments.length} cues by ${delta > 0 ? `+${delta}` : delta}s.`);
  };

  const handleFindReplace = () => {
    if (!findTerm.trim() || segments.length === 0) return;
    let replacements = 0;
    const escaped = findTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    setSegments((prev) =>
      prev.map((seg) => {
        const matches = seg.text.match(regex);
        if (!matches) return seg;
        replacements += matches.length;
        const nextText = seg.text.replace(regex, replaceTerm);
        return {
          ...seg,
          text: nextText,
          words: buildWordsForSegment(nextText, seg.start, seg.end, seg.words),
        };
      })
    );
    setStatusMessage(`Replaced ${replacements} occurrence(s) of "${findTerm}".`);
  };

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'SRT & VTT Editor' }]} />

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-10">
          <div className="max-w-2xl space-y-3 min-w-0">
            <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
              Free Online SRT &amp; VTT Editor
            </h1>
            <p className="cf-text-lead text-slate-300">
              Import existing SRT or WebVTT files, fix typos with find-and-replace, shift timings in
              bulk, and convert between SRT, VTT, and TXT locally in your browser.
            </p>
          </div>
          <Link
            to="/video-caption-generator"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition-colors whitespace-nowrap self-start lg:self-auto"
          >
            Need AI Video Transcription?
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".srt,.vtt,text/vtt,application/x-subrip,text/plain"
          onChange={(e) => void handleImportFile(e.target.files?.[0])}
          className="hidden"
        />

        {/* Action Toolbar */}
        <div className="rounded-2xl bg-[#12141C] border border-white/[0.08] p-4 sm:p-5 space-y-4 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                Import SRT / VTT File
              </button>
              <button
                type="button"
                onClick={handleAddCue}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Cue
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={segments.length === 0}
                onClick={() =>
                  downloadTextFile(exportToSRT(segments), `${filename}.srt`, 'application/x-subrip')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download .SRT
              </button>
              <button
                type="button"
                disabled={segments.length === 0}
                onClick={() =>
                  downloadTextFile(exportToVTT(segments), `${filename}.vtt`, 'text/vtt')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download .VTT
              </button>
              <button
                type="button"
                disabled={segments.length === 0}
                onClick={() =>
                  downloadTextFile(exportToTXT(segments), `${filename}.txt`, 'text/plain')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] disabled:opacity-40 transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                .TXT
              </button>
            </div>
          </div>

          {/* Bulk Time Shift + Find & Replace */}
          {segments.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-3 border-t border-white/[0.06]">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                <span className="text-slate-300">Bulk shift (sec):</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.1}
                  value={shiftSeconds}
                  onChange={(e) => setShiftSeconds(e.target.value)}
                  className="w-20 px-2.5 py-1.5 rounded-lg bg-[#0B0C10] border border-white/10 font-mono tabular-nums text-white"
                />
                <button
                  type="button"
                  onClick={() => handleBulkShift(-1)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 font-medium"
                >
                  − Earlier
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkShift(1)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 font-medium"
                >
                  + Later
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Search className="w-4 h-4 text-indigo-400 shrink-0" />
                <input
                  type="text"
                  value={findTerm}
                  onChange={(e) => setFindTerm(e.target.value)}
                  placeholder="Find..."
                  className="flex-1 min-w-[100px] px-2.5 py-1.5 rounded-lg bg-[#0B0C10] border border-white/10 text-white placeholder:text-slate-500"
                />
                <input
                  type="text"
                  value={replaceTerm}
                  onChange={(e) => setReplaceTerm(e.target.value)}
                  placeholder="Replace with..."
                  className="flex-1 min-w-[100px] px-2.5 py-1.5 rounded-lg bg-[#0B0C10] border border-white/10 text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={handleFindReplace}
                  className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 font-medium whitespace-nowrap"
                >
                  Replace All
                </button>
              </div>
            </div>
          )}

          {statusMessage && <p className="text-xs text-indigo-300">{statusMessage}</p>}
          {overlapCount > 0 && (
            <p className="text-xs text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {overlapCount} cue timestamp overlap(s) detected. Adjust start or end times below.
            </p>
          )}
        </div>

        {/* Empty State with Paste Box OR Editable Cue Table */}
        {segments.length === 0 ? (
          <div className="rounded-2xl bg-[#12141C] border border-white/[0.08] p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Paste raw SRT or WebVTT subtitles to begin editing
            </h2>
            <textarea
              rows={8}
              value={rawPaste}
              onChange={(e) => setRawPaste(e.target.value)}
              placeholder={`1\n00:00:00,500 --> 00:00:03,200\nWelcome to I Love Captions.\n\n2\n00:00:03,400 --> 00:00:06,100\nEdit timestamps or convert SRT to WebVTT instantly.`}
              className="w-full rounded-xl bg-[#0B0C10] border border-white/10 p-4 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleParsePasted}
                disabled={!rawPaste.trim()}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 transition-colors"
              >
                Parse &amp; Open in Editor
              </button>
              <button
                type="button"
                onClick={handleAddCue}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 transition-colors"
              >
                Start with Blank Cue
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#12141C] border border-white/[0.08] overflow-hidden">
            <div className="divide-y divide-white/[0.06]">
              {segments.map((seg, idx) => (
                <div
                  key={seg.id}
                  className="p-4 grid grid-cols-1 md:grid-cols-[56px_220px_1fr_40px] gap-3 items-start hover:bg-white/[0.02]"
                >
                  <div className="text-xs font-mono tabular-nums text-slate-500 pt-2">
                    #{idx + 1}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        aria-label={`Cue ${idx + 1} start time in seconds`}
                        value={Number(seg.start.toFixed(2))}
                        onChange={(e) => {
                          const start = Math.max(0, Number(e.target.value) || 0);
                          setSegments((prev) =>
                            prev.map((s) =>
                              s.id === seg.id
                                ? {
                                    ...s,
                                    start,
                                    end: Math.max(start + 0.1, s.end),
                                  }
                                : s
                            )
                          );
                        }}
                        className="flex-1 min-w-0 sm:flex-none sm:w-24 min-h-[38px] sm:min-h-0 px-2 py-1 rounded bg-[#0B0C10] border border-white/10 font-mono tabular-nums text-slate-200"
                      />
                      <span className="text-slate-500 shrink-0">→</span>
                      <input
                        type="number"
                        step={0.1}
                        min={seg.start + 0.1}
                        aria-label={`Cue ${idx + 1} end time in seconds`}
                        value={Number(seg.end.toFixed(2))}
                        onChange={(e) => {
                          const end = Math.max(seg.start + 0.1, Number(e.target.value) || seg.start + 0.5);
                          setSegments((prev) =>
                            prev.map((s) => (s.id === seg.id ? { ...s, end } : s))
                          );
                        }}
                        className="flex-1 min-w-0 sm:flex-none sm:w-24 min-h-[38px] sm:min-h-0 px-2 py-1 rounded bg-[#0B0C10] border border-white/10 font-mono tabular-nums text-slate-200"
                      />
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                      {formatTimecode(seg.start, ',')} → {formatTimecode(seg.end, ',')}
                    </p>
                  </div>

                  <textarea
                    rows={2}
                    aria-label={`Cue ${idx + 1} subtitle text`}
                    value={seg.text}
                    onChange={(e) => {
                      const text = e.target.value;
                      setSegments((prev) =>
                        prev.map((s) =>
                          s.id === seg.id
                            ? { ...s, text, words: buildWordsForSegment(text, s.start, s.end) }
                            : s
                        )
                      );
                    }}
                    className="w-full rounded-lg bg-[#0B0C10] border border-white/10 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none resize-none"
                  />

                  <button
                    type="button"
                    aria-label={`Delete cue ${idx + 1}`}
                    onClick={() => setSegments((prev) => prev.filter((s) => s.id !== seg.id))}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Helpful Technical Content on SRT vs VTT */}
        <section className="mt-16 pt-12 border-t border-white/[0.08] grid grid-cols-1 md:grid-cols-2 gap-8 text-sm text-slate-400 leading-relaxed">
          <div className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white">
              When to use SRT (.srt) subtitles
            </h2>
            <p>
              SubRip Text (.srt) is the universal closed-caption format accepted by YouTube,
              LinkedIn, Facebook, Premiere Pro, Final Cut Pro, and VLC. Each cue consists of a
              sequential number, a comma-millisecond timestamp range, and plain caption text.
            </p>
          </div>
          <div className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white">
              When to use WebVTT (.vtt) subtitles
            </h2>
            <p>
              Web Video Text Tracks (.vtt) is the modern W3C standard for HTML5{' '}
              <code className="font-mono text-xs text-slate-300">&lt;track&gt;</code> elements,
              Vimeo, learning platforms, and web players. It uses period-millisecond timestamps and
              begins with a <code className="font-mono text-xs text-slate-300">WEBVTT</code> header.
            </p>
          </div>
        </section>
      </div>
    </Layout>
  );
};
