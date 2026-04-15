import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";

// ─── Keyword Chip ────────────────────────────────────────────────────────────
function KeywordChip({ kw, onToggle, onDelete, onEdit }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(kw.keyword);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const save = async () => {
    if (value.trim() && value.trim() !== kw.keyword) {
      await onEdit(kw.id, value.trim());
    }
    setEditing(false);
  };

  return (
    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-all ${
      kw.approved
        ? "bg-green-50 border-green-300 text-green-800"
        : "bg-red-50 border-red-200 text-red-700 opacity-60"
    }`}>
      {editing ? (
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") { setValue(kw.keyword); setEditing(false); } }}
          className="bg-transparent outline-none w-40 text-sm"
        />
      ) : (
        <span
          className="cursor-text"
          onDoubleClick={() => setEditing(true)}
          title="Double-click to edit"
        >
          {kw.keyword}
        </span>
      )}

      {/* Toggle approved */}
      <button
        onClick={() => onToggle(kw.id, !kw.approved)}
        title={kw.approved ? "Reject" : "Approve"}
        className="text-gray-400 hover:text-gray-700 ml-0.5"
      >
        {kw.approved ? (
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>

      {/* Delete */}
      <button
        onClick={() => onDelete(kw.id)}
        title="Delete"
        className="text-gray-300 hover:text-red-500"
      >
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function RunDetailPage() {
  const { id } = useParams();
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [proposing, setProposing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");
  const pollRef = useRef(null);

  const fetchRun = useCallback(async () => {
    try {
      const data = await api.getRun(id);
      setRun(data);
      return data;
    } catch (err) {
      toast.error(err.message);
    }
  }, [id]);

  // Poll while searching
  useEffect(() => {
    if (run?.status === "searching") {
      pollRef.current = setInterval(async () => {
        const data = await fetchRun();
        if (data?.status !== "searching") {
          clearInterval(pollRef.current);
          setSearching(false);
          if (data?.status === "done") toast.success("URL search complete!");
          if (data?.status === "failed") toast.error("Search failed");
        }
      }, 2500);
    }
    return () => clearInterval(pollRef.current);
  }, [run?.status, fetchRun]);

  useEffect(() => {
    fetchRun().finally(() => setLoading(false));
  }, [fetchRun]);

  const handleProposeKeywords = async () => {
    setProposing(true);
    try {
      const updated = await api.proposeKeywords(id);
      setRun(updated);
      toast.success(`${updated.keywords.length} keywords proposed!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProposing(false);
    }
  };

  const handleToggle = async (kwId, approved) => {
    try {
      const updated = await api.updateKeyword(kwId, { approved });
      setRun((r) => ({ ...r, keywords: r.keywords.map((k) => k.id === kwId ? { ...k, approved } : k) }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleEdit = async (kwId, keyword) => {
    try {
      await api.updateKeyword(kwId, { keyword });
      setRun((r) => ({ ...r, keywords: r.keywords.map((k) => k.id === kwId ? { ...k, keyword } : k) }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (kwId) => {
    try {
      await api.deleteKeyword(kwId);
      setRun((r) => ({ ...r, keywords: r.keywords.filter((k) => k.id !== kwId) }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAddKeyword = async (e) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    try {
      const kw = await api.addKeyword(id, newKeyword.trim());
      setRun((r) => ({ ...r, keywords: [...r.keywords, kw] }));
      setNewKeyword("");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleFindUrls = async () => {
    setSearching(true);
    try {
      await api.findUrls(id);
      setRun((r) => ({ ...r, status: "searching" }));
      toast("Searching YouTube for each keyword…", { icon: "🔍" });
    } catch (err) {
      toast.error(err.message);
      setSearching(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full" />
    </div>
  );

  if (!run) return <div className="text-center text-gray-500 py-16">Run not found</div>;

  const approvedCount = run.keywords.filter((k) => k.approved).length;
  const langLabel = { turkish: "🇹🇷 Turkish", english: "🇬🇧 English", both: "🌐 Both" }[run.language] || run.language;

  // Group video results by keyword
  const videosByKeyword = {};
  run.video_results.forEach((v) => {
    const key = v.source_keyword || "Unknown";
    if (!videosByKeyword[key]) videosByKeyword[key] = [];
    videosByKeyword[key].push(v);
  });

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{run.topic}</h2>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-sm text-gray-500">{langLabel}</span>
              <span className="text-gray-300">·</span>
              <StatusBadge status={run.status} />
              <span className="text-gray-300">·</span>
              <span className="text-sm text-gray-500">Run #{run.id}</span>
            </div>
          </div>
          {run.status === "done" && (
            <a
              href={api.exportUrl(run.id)}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
              download
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export Excel
            </a>
          )}
        </div>
      </div>

      {/* ── Step 1: Keywords ────────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-gray-900">Step 1 — Keywords</h3>
            <p className="text-sm text-gray-500 mt-0.5">
              {run.keywords.length > 0
                ? `${approvedCount} of ${run.keywords.length} approved · Double-click to edit`
                : "No keywords yet — propose them below"}
            </p>
          </div>
          <button
            onClick={handleProposeKeywords}
            disabled={proposing}
            className="flex items-center gap-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            {proposing ? (
              <>
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Generating…
              </>
            ) : (
              <>✨ {run.keywords.length > 0 ? "Re-propose" : "Propose Keywords"}</>
            )}
          </button>
        </div>

        {run.keywords.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {run.keywords.map((kw) => (
              <KeywordChip
                key={kw.id}
                kw={kw}
                onToggle={handleToggle}
                onDelete={handleDelete}
                onEdit={handleEdit}
              />
            ))}
          </div>
        )}

        {/* Add keyword */}
        <form onSubmit={handleAddKeyword} className="flex gap-2 mt-4">
          <input
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            placeholder="Add a keyword manually…"
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!newKeyword.trim()}
            className="bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Add
          </button>
        </form>
      </div>

      {/* ── Step 2: Find URLs ──────────────────────────────────────────────── */}
      {run.keywords.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900">Step 2 — Find URLs</h3>
              <p className="text-sm text-gray-500 mt-0.5">
                {approvedCount > 0
                  ? `Search YouTube for ${approvedCount} approved keyword${approvedCount > 1 ? "s" : ""}`
                  : "Approve at least one keyword first"}
              </p>
            </div>
            <button
              onClick={handleFindUrls}
              disabled={approvedCount === 0 || run.status === "searching" || searching}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors"
            >
              {run.status === "searching" || searching ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Searching…
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.54 3.5 12 3.5 12 3.5s-7.54 0-9.38.55A3.02 3.02 0 0 0 .5 6.19C0 8.04 0 12 0 12s0 3.96.5 5.81a3.02 3.02 0 0 0 2.12 2.14C4.46 20.5 12 20.5 12 20.5s7.54 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14C24 15.96 24 12 24 12s0-3.96-.5-5.81zM9.75 15.5V8.5l6.25 3.5-6.25 3.5z"/>
                  </svg>
                  Find URLs
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Results ─────────────────────────────────────────────────── */}
      {(run.video_results.length > 0 || run.channel_results.length > 0) && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold text-gray-900">Step 3 — Results</h3>
              <p className="text-sm text-gray-500 mt-0.5">
                {run.video_results.length} videos · {run.channel_results.length} channels
              </p>
            </div>
            <a
              href={api.exportUrl(run.id)}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              download
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export Excel
            </a>
          </div>

          {/* Videos by keyword */}
          {Object.entries(videosByKeyword).length > 0 && (
            <div className="mb-8">
              <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Videos</h4>
              <div className="space-y-4">
                {Object.entries(videosByKeyword).map(([keyword, videos]) => (
                  <div key={keyword}>
                    <p className="text-xs font-medium text-blue-600 mb-1.5 bg-blue-50 inline-block px-2 py-0.5 rounded">
                      {keyword}
                    </p>
                    <div className="space-y-1">
                      {videos.map((v) => (
                        <div key={v.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50">
                          <div className="w-5 h-5 bg-red-100 rounded flex items-center justify-center flex-shrink-0 mt-0.5">
                            <svg className="w-3 h-3 text-red-600" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.54 3.5 12 3.5 12 3.5s-7.54 0-9.38.55A3.02 3.02 0 0 0 .5 6.19C0 8.04 0 12 0 12s0 3.96.5 5.81a3.02 3.02 0 0 0 2.12 2.14C4.46 20.5 12 20.5 12 20.5s7.54 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14C24 15.96 24 12 24 12s0-3.96-.5-5.81zM9.75 15.5V8.5l6.25 3.5-6.25 3.5z"/>
                            </svg>
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm text-gray-800 truncate">{v.title || "—"}</p>
                            <a href={v.url} target="_blank" rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline truncate block">
                              {v.url}
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Channels */}
          {run.channel_results.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Channels</h4>
              <div className="grid grid-cols-1 gap-2">
                {run.channel_results.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                    <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                      <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800">{c.channel_name || "Channel"}</p>
                      <a href={c.channel_url} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline truncate block">
                        {c.channel_url}
                      </a>
                    </div>
                    <span className="text-xs text-gray-400 flex-shrink-0">{c.source_keyword}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
