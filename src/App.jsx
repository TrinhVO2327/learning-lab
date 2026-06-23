import { useState, useEffect, useRef } from "react";
import { Plus, X, Check, Trash2, RefreshCw, Flame, Brain, Sparkles, Repeat, Calendar, Upload, FileText, Eye, AlertTriangle } from "lucide-react";

const INTERVALS = [1, 3, 7, 14, 30];

const STEPS = [
  { t: "Pre-test first", s: "Quiz yourself before studying anything" },
  { t: "Active recall", s: "Close the book, write it from memory" },
  { t: "Elaborate", s: "Ask why, how, what's the mechanism" },
  { t: "Interleave", s: "Mix subjects & problem types" },
  { t: "Re-test differently", s: "New format, new context" },
  { t: "Spaced review", s: "Clear today's due reviews" },
];

const MESSAGES = [
  "The forgetting curve doesn't care how hard you studied, only how often you come back. Reviews due today aren't optional.",
  "A mistake you don't review is a mistake you're scheduled to repeat on the next exam.",
  "Cramming is just spaced repetition you procrastinated into one painful night. Do the reps now.",
  "Your brain keeps what you make it retrieve. Skip the recall, lose the memory.",
  "30 minutes of active recall beats 3 hours of rereading. You already know this. Now act on it.",
  "Every review you ignore quietly resets the clock toward forgetting. Show up before it's gone.",
  "The wrong answers you study become the questions you ace. Don't waste a single mistake.",
];

const SUBJECT_PILLS = [
  "bg-pink-100 text-pink-700 border-pink-200",
  "bg-rose-100 text-rose-700 border-rose-200",
  "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
  "bg-purple-100 text-purple-700 border-purple-200",
];

function dkey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayKey() { return dkey(new Date()); }
function addDaysKey(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return dkey(d);
}
function daysUntil(k) {
  if (!k) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((new Date(k + "T00:00:00") - now) / 86400000);
}
function hashSubject(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % SUBJECT_PILLS.length;
  return Math.abs(h);
}

export default function LearningDashboard() {
  const [loaded, setLoaded] = useState(false);
  const [topics, setTopics] = useState([]);
  const [habitLog, setHabitLog] = useState({});
  const [msgIndex, setMsgIndex] = useState(0);
  const [revealed, setRevealed] = useState({});

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");

  const [importSubject, setImportSubject] = useState("");
  const [file, setFile] = useState(null);
  const [fileData, setFileData] = useState(null);
  const [fileType, setFileType] = useState("");
  const [pasteInput, setPasteInput] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = localStorage.getItem("study-dashboard-v2");
        if (raw) {
          const s = JSON.parse(raw);
          setTopics(s.topics || []);
          const cutoff = addDaysKey(-60);
          const pruned = {};
          Object.entries(s.habitLog || {}).forEach(([k, v]) => { if (k >= cutoff) pruned[k] = v; });
          setHabitLog(pruned);
        }
      } catch (e) {}
      setMsgIndex(Math.floor(Math.random() * MESSAGES.length));
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    (async () => {
      try { localStorage.setItem("study-dashboard-v2", JSON.stringify({ topics, habitLog })); } catch (e) {}
    })();
  }, [topics, habitLog, loaded]);

  useEffect(() => {
    const id = setInterval(() => setMsgIndex((i) => (i + 1) % MESSAGES.length), 9000);
    return () => clearInterval(id);
  }, []);

  function addTopic() {
    const n = name.trim();
    if (!n) return;
    setTopics((prev) => [...prev, { id: Date.now(), name: n, subject: subject.trim(), reviewsDone: 0, nextReview: addDaysKey(INTERVALS[0]), createdAt: todayKey() }]);
    setName(""); setSubject("");
  }

  function gradeReview(id, solid) {
    setRevealed((r) => { const c = { ...r }; delete c[id]; return c; });
    setTopics((prev) => prev.map((t) => {
      if (t.id !== id) return t;
      if (solid) {
        const done = t.reviewsDone + 1;
        if (done >= INTERVALS.length) return { ...t, reviewsDone: done, nextReview: null };
        return { ...t, reviewsDone: done, nextReview: addDaysKey(INTERVALS[done]) };
      }
      return { ...t, nextReview: addDaysKey(1) };
    }));
  }

  function removeTopic(id) { setTopics((prev) => prev.filter((t) => t.id !== id)); }

  const today = todayKey();
  const rawHabits = habitLog[today] || [];
  const todayHabits = Array.from({ length: STEPS.length }, (_, i) => !!rawHabits[i]);

  function toggleHabit(i) {
    setHabitLog((prev) => {
      const cur = prev[today] ? [...prev[today]] : Array(STEPS.length).fill(false);
      cur[i] = !cur[i];
      return { ...prev, [today]: cur };
    });
  }

  function computeStreak() {
    let streak = 0;
    let offset = 0;
    const todayCount = (habitLog[today] || []).filter(Boolean).length;
    if (todayCount === 0) offset = -1;
    for (let i = offset; i > -60; i--) {
      const count = (habitLog[addDaysKey(i)] || []).filter(Boolean).length;
      if (count >= 1) streak++; else break;
    }
    return streak;
  }

  function onFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f); setFileType(f.type); setError("");
    const r = new FileReader();
    r.onload = () => setFileData(r.result.split(",")[1]);
    r.readAsDataURL(f);
  }
  function clearFile() {
    setFile(null); setFileData(null); setFileType("");
    if (fileRef.current) fileRef.current.value = "";
  }

  async function analyzeTest() {
    if (!fileData && !pasteInput.trim()) return;
    setAnalyzing(true); setError(""); setResults(null);
    try {
      const content = [];
      if (fileData) {
        if (fileType === "application/pdf") content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: fileData } });
        else if (fileType.startsWith("image/")) content.push({ type: "image", source: { type: "base64", media_type: fileType, data: fileData } });
      }
      let prompt = "You are analyzing a student's graded test or quiz. Find ONLY the questions the student answered incorrectly or only partially correctly. For each one, give the question, the student's wrong answer, the correct answer, and a clear 1-2 sentence reason explaining the mistake and why the correct answer is right. Infer wrong answers from any X marks, crossed-out work, point deductions, or score notes. Respond with ONLY a valid JSON array and nothing else, no markdown fences, no preamble. Each element must be exactly: {\"question\": \"...\", \"yourAnswer\": \"...\", \"correctAnswer\": \"...\", \"reason\": \"...\"}. If you find no wrong answers, return [].";
      if (pasteInput.trim()) prompt += "\n\nTest content, link, or notes provided by the student:\n" + pasteInput.trim();
      content.push({ type: "text", text: prompt });

      const body = { model: "claude-sonnet-4-6", max_tokens: 1000, messages: [{ role: "user", content }] };

      const res = await fetch("/api/anthropic/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": import.meta.env.VITE_ANTHROPIC_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      const text = (data.content || []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
      let clean = text.replace(/```json|```/g, "").trim();
      let parsed;
      try {
        parsed = JSON.parse(clean);
      } catch (e) {
        const start = clean.indexOf("[");
        const end = clean.lastIndexOf("]");
        if (start !== -1 && end !== -1) parsed = JSON.parse(clean.slice(start, end + 1));
        else throw e;
      }
      if (!Array.isArray(parsed)) throw new Error("bad shape");
      setResults(parsed);
      if (parsed.length === 0) setError("No wrong answers detected. If this was a graded test, make sure the marks or correct answers are visible.");
    } catch (e) {
      setError("Couldn't read that one. A clear PDF or photo of a graded test works best. Try again or paste the questions as text.");
    } finally {
      setAnalyzing(false);
    }
  }

  function saveResult(r, idx) {
    setTopics((prev) => [...prev, {
      id: Date.now() + idx,
      name: r.question.length > 80 ? r.question.slice(0, 80) + "…" : r.question,
      subject: importSubject.trim() || "Test review",
      reviewsDone: 0, nextReview: addDaysKey(INTERVALS[0]), createdAt: todayKey(),
      question: r.question, correctAnswer: r.correctAnswer, reason: r.reason,
    }]);
    setResults((prev) => prev.filter((_, i) => i !== idx));
  }
  function saveAll() {
    const base = Date.now();
    setTopics((prev) => [...prev, ...results.map((r, i) => ({
      id: base + i,
      name: r.question.length > 80 ? r.question.slice(0, 80) + "…" : r.question,
      subject: importSubject.trim() || "Test review",
      reviewsDone: 0, nextReview: addDaysKey(INTERVALS[0]), createdAt: todayKey(),
      question: r.question, correctAnswer: r.correctAnswer, reason: r.reason,
    }))]);
    setResults(null); clearFile(); setPasteInput("");
  }

  const due = topics.filter((t) => t.nextReview && t.nextReview <= today).sort((a, b) => a.nextReview.localeCompare(b.nextReview));
  const habitsDone = todayHabits.filter(Boolean).length;
  const streak = computeStreak();
  const sortedTopics = [...topics].sort((a, b) => {
    if (!a.nextReview && !b.nextReview) return 0;
    if (!a.nextReview) return 1;
    if (!b.nextReview) return -1;
    return a.nextReview.localeCompare(b.nextReview);
  });

  if (!loaded) return <div className="min-h-screen bg-pink-50 flex items-center justify-center text-pink-300">Loading your dashboard…</div>;

  return (
    <div className="min-h-screen bg-pink-50 text-stone-800 p-4 sm:p-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-4">
          <h1 className="text-3xl font-bold text-stone-900 tracking-tight flex items-center gap-2"><Brain size={28} className="text-pink-500" /> Learning Lab</h1>
          <p className="text-pink-500/80 text-sm mt-0.5 font-medium">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
        </div>

        <div className="mb-5 rounded-2xl bg-gradient-to-r from-pink-300 to-rose-200 border border-pink-300 p-4 sm:p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex-shrink-0 w-9 h-9 rounded-xl bg-pink-500/90 flex items-center justify-center"><Flame size={20} className="text-white" /></div>
            <div className="flex-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-pink-700">Don't feed the forgetting curve</span>
              <p className="text-stone-900 font-semibold leading-snug mt-1">{MESSAGES[msgIndex]}</p>
              {due.length > 0 ? (
                <p className="text-sm text-rose-700 mt-2 flex items-center gap-1.5 font-semibold"><AlertTriangle size={14} />{due.length} {due.length === 1 ? "item is" : "items are"} due for review right now. Memory you don't refresh is memory you lose.</p>
              ) : topics.length > 0 ? (
                <p className="text-sm text-pink-700/80 mt-2 font-medium">Nothing due today. Keep adding what you study so the schedule stays ahead of forgetting.</p>
              ) : null}
            </div>
            <button onClick={() => setMsgIndex((i) => (i + 1) % MESSAGES.length)} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-pink-400/40 text-pink-700 transition" title="Another one"><RefreshCw size={16} /></button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <Stat icon={<Repeat size={18} />} value={due.length} label="Reviews due" urgent={due.length > 0} />
          <Stat icon={<Check size={18} />} value={`${habitsDone}/${STEPS.length}`} label="Habits today" />
          <Stat icon={<Flame size={18} />} value={streak} label="Day streak" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-pink-200 p-5 shadow-sm">
            <h2 className="font-bold text-stone-900 flex items-center gap-2 mb-1"><Repeat size={18} className="text-pink-500" /> Due for Review</h2>
            <p className="text-xs text-pink-500/70 mb-4">Recall it first from memory. No peeking. Then grade yourself.</p>
            {due.length === 0 ? (
              <div className="text-center py-10"><Sparkles size={28} className="text-pink-300 mx-auto mb-2" /><p className="text-pink-500/60 text-sm">All caught up. Nothing to review today.</p></div>
            ) : (
              <div className="space-y-2.5">
                {due.map((t) => (
                  <div key={t.id} className="px-4 py-3 rounded-xl border border-rose-200 bg-rose-50/60">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-stone-800 text-sm">{t.question ? "Q: " + t.question : t.name}</span>
                      {t.subject && <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 ${SUBJECT_PILLS[hashSubject(t.subject)]}`}>{t.subject}</span>}
                    </div>
                    <div className="text-xs text-stone-400 mb-2.5">Review {t.reviewsDone + 1} of {INTERVALS.length}</div>
                    {t.question && (
                      revealed[t.id] ? (
                        <div className="mb-3 p-2.5 rounded-lg bg-white border border-stone-200 text-sm space-y-1">
                          <div><span className="font-semibold text-emerald-600">Answer: </span><span className="text-stone-700">{t.correctAnswer}</span></div>
                          <div className="text-stone-500 text-xs"><span className="font-semibold">Why: </span>{t.reason}</div>
                        </div>
                      ) : (
                        <button onClick={() => setRevealed((r) => ({ ...r, [t.id]: true }))} className="mb-3 w-full py-1.5 rounded-lg border border-stone-300 text-stone-500 text-xs font-semibold hover:bg-stone-50 flex items-center justify-center gap-1.5"><Eye size={13} /> Reveal answer</button>
                      )
                    )}
                    <div className="flex gap-2">
                      <button onClick={() => gradeReview(t.id, true)} className="flex-1 py-2 bg-pink-500 text-white rounded-lg text-sm font-semibold hover:bg-pink-600 transition flex items-center justify-center gap-1.5"><Check size={15} /> Recalled it</button>
                      <button onClick={() => gradeReview(t.id, false)} className="flex-1 py-2 bg-white border border-stone-300 text-stone-600 rounded-lg text-sm font-semibold hover:bg-stone-50 transition">Shaky, redo tomorrow</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-pink-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-stone-900 flex items-center gap-2"><Check size={18} className="text-pink-500" /> Core Techniques</h2>
              <span className="text-xs font-semibold text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full">{habitsDone}/{STEPS.length}</span>
            </div>
            <div className="space-y-1">
              {STEPS.map((step, i) => {
                const done = todayHabits[i];
                return (
                  <button key={i} onClick={() => toggleHabit(i)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition ${done ? "bg-pink-50 border-pink-200" : "bg-white border-transparent hover:bg-stone-50"}`}>
                    <span className={`flex-shrink-0 w-5 h-5 rounded-md border-2 flex items-center justify-center transition ${done ? "bg-pink-500 border-pink-500" : "border-stone-300"}`}>{done && <Check size={13} className="text-white" />}</span>
                    <span className="flex-shrink-0 text-xs font-bold text-pink-400 w-4">{i + 1}</span>
                    <span className="min-w-0">
                      <span className={`block text-sm font-medium ${done ? "text-stone-400 line-through" : "text-stone-700"}`}>{step.t}</span>
                      <span className="block text-[11px] text-stone-400">{step.s}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-pink-200 p-5 shadow-sm lg:col-span-2">
            <h2 className="font-bold text-stone-900 flex items-center gap-2 mb-1"><Upload size={18} className="text-pink-500" /> Import a Test</h2>
            <p className="text-xs text-pink-500/70 mb-4">Drop in a graded test and I'll pull out every wrong answer, the fix, and why you missed it, then save them as review cards.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <input value={importSubject} onChange={(e) => setImportSubject(e.target.value)} placeholder="Label these (e.g. CSE 3318 Exam 2)" className="px-3 py-2.5 rounded-xl border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300 bg-pink-50/40" />
              <div>
                <input ref={fileRef} type="file" accept="application/pdf,image/*" onChange={onFile} className="hidden" />
                {file ? (
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-pink-300 bg-pink-50 text-sm">
                    <FileText size={16} className="text-pink-500 flex-shrink-0" />
                    <span className="truncate flex-1 text-stone-700">{file.name}</span>
                    <button onClick={clearFile} className="text-stone-400 hover:text-rose-500"><X size={15} /></button>
                  </div>
                ) : (
                  <button onClick={() => fileRef.current && fileRef.current.click()} className="w-full px-3 py-2.5 rounded-xl border border-dashed border-pink-300 text-sm text-pink-600 hover:bg-pink-50 transition flex items-center justify-center gap-2"><Upload size={15} /> Upload PDF or image</button>
                )}
              </div>
            </div>

            <textarea value={pasteInput} onChange={(e) => setPasteInput(e.target.value)} placeholder="…or paste a link to the test, or type the questions and your answers here" rows={2} className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300 mb-3 resize-none" />

            <button onClick={analyzeTest} disabled={analyzing || (!fileData && !pasteInput.trim())} className={`w-full py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 ${analyzing || (!fileData && !pasteInput.trim()) ? "bg-stone-200 text-stone-400 cursor-not-allowed" : "bg-pink-500 text-white hover:bg-pink-600"}`}>
              {analyzing ? <><RefreshCw size={16} className="animate-spin" /> Reading your test…</> : <><Sparkles size={16} /> Find my mistakes</>}
            </button>

            {error && <p className="text-xs text-rose-500 mt-3 text-center">{error}</p>}

            {results && results.length > 0 && (
              <div className="mt-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-stone-700">{results.length} mistake{results.length === 1 ? "" : "s"} found</span>
                  <button onClick={saveAll} className="text-sm font-semibold text-pink-600 hover:text-pink-700 flex items-center gap-1"><Plus size={15} /> Save all to reviews</button>
                </div>
                <div className="space-y-2.5">
                  {results.map((r, i) => (
                    <div key={i} className="p-3.5 rounded-xl border border-pink-200 bg-pink-50/40">
                      <div className="font-semibold text-stone-800 text-sm mb-2">{r.question}</div>
                      <div className="text-xs space-y-1 mb-2.5">
                        <div className="flex gap-1.5"><span className="font-semibold text-rose-500 flex-shrink-0">You:</span><span className="text-stone-500 line-through">{r.yourAnswer}</span></div>
                        <div className="flex gap-1.5"><span className="font-semibold text-emerald-600 flex-shrink-0">Correct:</span><span className="text-stone-700">{r.correctAnswer}</span></div>
                        <div className="flex gap-1.5"><span className="font-semibold text-stone-500 flex-shrink-0">Why:</span><span className="text-stone-500">{r.reason}</span></div>
                      </div>
                      <button onClick={() => saveResult(r, i)} className="text-xs font-semibold text-pink-600 hover:text-pink-700 flex items-center gap-1"><Plus size={13} /> Save to reviews</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-pink-200 p-5 shadow-sm lg:col-span-2">
            <h2 className="font-bold text-stone-900 flex items-center gap-2 mb-1"><Calendar size={18} className="text-pink-500" /> In Rotation</h2>
            <p className="text-xs text-pink-500/70 mb-4">Add a topic right after you study it. Reviews schedule automatically at 1, 3, 7, 14, then 30 days.</p>
            <div className="flex gap-2 mb-4">
              <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTopic()} placeholder="What did you study? (e.g. Binary Search Trees)" className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300 bg-pink-50/40" />
              <input value={subject} onChange={(e) => setSubject(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTopic()} placeholder="Subject" className="w-28 sm:w-36 px-3 py-2.5 rounded-xl border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300" />
              <button onClick={addTopic} className="flex-shrink-0 p-2.5 bg-pink-500 text-white rounded-xl hover:bg-pink-600 transition"><Plus size={18} /></button>
            </div>
            {topics.length === 0 ? (
              <p className="text-pink-500/50 text-sm text-center py-6">Nothing in rotation yet. Add what you studied today, or import a test above.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sortedTopics.map((t) => {
                  const d = daysUntil(t.nextReview);
                  const isDue = t.nextReview && d !== null && d <= 0;
                  return (
                    <div key={t.id} className={`group px-3.5 py-3 rounded-xl border ${isDue ? "bg-rose-50/60 border-rose-200" : !t.nextReview ? "bg-emerald-50/50 border-emerald-200" : "bg-pink-50/40 border-pink-200"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-800 text-sm truncate">{t.name}</span>
                        <button onClick={() => removeTopic(t.id)} className="opacity-0 group-hover:opacity-100 transition text-stone-300 hover:text-rose-500 flex-shrink-0"><Trash2 size={14} /></button>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex gap-1">{INTERVALS.map((_, i) => <span key={i} className={`w-1.5 h-1.5 rounded-full ${i < t.reviewsDone ? "bg-pink-500" : "bg-pink-200"}`} />)}</div>
                        {t.subject && <span className="text-[10px] text-stone-400 truncate">{t.subject}</span>}
                        <span className={`text-[11px] font-semibold ml-auto flex-shrink-0 ${!t.nextReview ? "text-emerald-600" : isDue ? "text-rose-600" : "text-pink-500"}`}>{!t.nextReview ? "Locked in" : isDue ? "Due now" : d === 1 ? "Tomorrow" : `${d}d`}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-pink-500/50 mt-6">Saves automatically. Reviews follow the 1 → 3 → 7 → 14 → 30 day ladder, then a topic locks in.</p>
      </div>
    </div>
  );
}

function Stat({ icon, value, label, urgent }) {
  return (
    <div className={`rounded-2xl p-4 border shadow-sm ${urgent ? "bg-rose-50 border-rose-200" : "bg-white border-pink-200"}`}>
      <div className={`mb-1.5 ${urgent ? "text-rose-500" : "text-pink-500"}`}>{icon}</div>
      <div className="text-2xl font-bold text-stone-900 tabular-nums">{value}</div>
      <div className="text-xs text-stone-500 mt-0.5">{label}</div>
    </div>
  );
}
