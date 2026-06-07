import { useState, useEffect, useRef } from "react";
import Head from "next/head";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

// ── helpers ──────────────────────────────────────────────────────────────────

function formatContent(text) {
  if (!text) return [];

  // Insert newline before ### markers
  let normalized = text.replace(/([^\n])(###)/g, "$1\n$2");

  const lines = normalized.split("\n").filter((l) => l.trim() !== "");
  const blocks = [];
  let currentBlock = null;

  lines.forEach((line) => {
    const trimmed = line.trim();
    const headingMatch = trimmed.match(/^###\s*(.+)/);

    if (headingMatch) {
      if (currentBlock) blocks.push(currentBlock);

      // Full heading text e.g. "Recommended Degrees"
      let headingRaw = headingMatch[1].trim();

      // Check if heading contains a colon — split into heading + first bullet
      // e.g. "Recommended Degrees: Master of Science..." → heading="Recommended Degrees", bullet="Master of Science..."
      const colonIdx = headingRaw.indexOf(":");
      let firstItem = null;
      if (colonIdx !== -1) {
        firstItem = headingRaw.slice(colonIdx + 1).trim();
        headingRaw = headingRaw.slice(0, colonIdx).trim();
      }

      const heading = headingRaw
        .toLowerCase()
        .replace(/\b\w/g, (s) => s.toUpperCase());

      currentBlock = { heading, items: [] };

      // If there was content after the colon, split it into bullets
      if (firstItem) {
        firstItem.split(",").map((p) => p.trim()).filter(Boolean).forEach((p) => {
          const formatted = p.toLowerCase().replace(/\b\w/g, (s) => s.toUpperCase());
          currentBlock.items.push(formatted);
        });
      }
    } else {
      let cleanLine = trimmed.replace(/^[\-\*\s\•\+\d\.#]+/g, "").trim();
      if (!cleanLine) return;

      // Split long comma-separated lines into individual bullets
      if (cleanLine.length > 60 && cleanLine.includes(",")) {
        cleanLine.split(",").map((p) => p.trim()).filter(Boolean).forEach((p) => {
          const formatted = p.toLowerCase().replace(/\b\w/g, (s) => s.toUpperCase());
          if (currentBlock) currentBlock.items.push(formatted);
          else blocks.push({ heading: null, items: [formatted] });
        });
      } else {
        cleanLine = cleanLine.toLowerCase().replace(/\b\w/g, (s) => s.toUpperCase());
        if (currentBlock) currentBlock.items.push(cleanLine);
        else blocks.push({ heading: null, items: [cleanLine] });
      }
    }
  });

  if (currentBlock) blocks.push(currentBlock);
  return blocks;
}

function ContentBlock({ blocks }) {
  return (
    <div className="space-y-6">
      {blocks.map((block, i) =>
        block.heading ? (
          <div key={i}>
            <h4
              className="text-xs font-black uppercase tracking-[0.15em] mb-2"
              style={{ color: "var(--accent)" }}
            >
              {block.heading}
            </h4>
            <div className="space-y-1.5">
              {block.items.map((item, j) => (
                <div
                  key={j}
                  className="flex items-start gap-3 px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-100"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-2 shrink-0"
                    style={{ background: "var(--accent)" }}
                  />
                  <span className="text-slate-800 text-base font-semibold leading-snug">
  {item}
</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          block.items.map((item, j) => (
            <div
              key={`${i}-${j}`}
              className="px-4 py-2.5 bg-white border border-slate-100 rounded-lg text-sm font-semibold text-slate-700"
            >
              {item}
            </div>
          ))
        )
      )}
    </div>
  );
}

// ── main page ────────────────────────────────────────────────────────────────

export default function Home() {
  const [degree, setDegree] = useState("BS in Computer Science");
  const [area, setArea] = useState("Computer Science");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState("academic");
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);

  // Load history from localStorage on mount
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("pathfinder_history") || "[]"
      );
      setHistory(saved);
    } catch {}
  }, []);

  const saveToHistory = (deg, ar) => {
    let h = history.filter((x) => !(x.degree === deg && x.area === ar));
    h.unshift({ degree: deg, area: ar });
    h = h.slice(0, 4);
    setHistory(h);
    localStorage.setItem("pathfinder_history", JSON.stringify(h));
  };

  const analyzePath = async () => {
    if (!degree || !area) {
      alert("Please specify both degree and area.");
      return;
    }
    setError(null);
    setLoading(true);
    setData(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ degree, area }),
      });

      if (!response.ok) throw new Error("API Error");
      const result = await response.json();

      saveToHistory(degree, area);
      setData(result);
      setActiveTab("academic");
    } catch (e) {
      setError("Connection failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const applyHistory = (deg, ar) => {
    setDegree(deg);
    setArea(ar);
  };

  // Trigger analyzePath when applyHistory is called via a small effect
  const [pendingAnalyze, setPendingAnalyze] = useState(false);
  const applyAndAnalyze = (deg, ar) => {
    setDegree(deg);
    setArea(ar);
    setPendingAnalyze(true);
  };
  useEffect(() => {
    if (pendingAnalyze) {
      setPendingAnalyze(false);
      analyzePath();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAnalyze]);

  const salaryData = data?.advice?.salary_benchmarks || [
    70000, 95000, 130000, 165000,
  ];
  const chartData = {
    labels: [
      "Entry Role",
      "Mid Specialist",
      "Senior Lead",
      "Principal Architect",
    ],
    datasets: [
      {
        data: salaryData,
        backgroundColor: "#800020",
        borderRadius: 6,
        maxBarThickness: 32,
      },
    ],
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        grid: { color: "#f1f3f6" },
        ticks: { font: { family: "Plus Jakarta Sans", size: 11 } },
      },
      x: {
        grid: { display: false },
        ticks: {
          font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
        },
      },
    },
  };

  const academicBlocks = data
    ? formatContent(data.advice.academic_advice)
    : [];
  const careerBlocks = data ? formatContent(data.advice.career_advice) : [];
  const jobs = data?.jobs || [];
  const skillGap = data?.advice?.skill_gap || [];

  return (
    <>
      <Head>
        <title>Pathfinder | AI Career Intelligence</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>

      <div className="min-h-screen pb-20">
        {/* Nav */}
        <nav className="max-w-7xl mx-auto px-8 py-6 flex justify-between items-center">
          <div className="flex items-center space-x-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
              style={{ background: "var(--primary)" }}
            >
              <i className="fas fa-compass text-white text-sm" />
            </div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
              PATHFINDER
            </h1>
          </div>
          <div
            className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg"
            style={{ color: "var(--accent)", background: "#fdf2f4" }}
          >
            v2.0 AI Protocol
          </div>
        </nav>

        {/* Main */}
        <main className="max-w-7xl mx-auto px-8 mt-4">
          {/* Hero */}
          <section className="mb-10 text-left">
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-3 tracking-tight">
              Architect your{" "}
              <span style={{ color: "var(--accent)" }}>future.</span>
            </h2>
            <p className="text-slate-600 text-base leading-relaxed max-w-2xl">
              Combine academic foundations with real-time market data to map
              your professional trajectory.
            </p>
          </section>

          {/* Input card */}
          <section className="glass-card rounded-2xl p-6 mb-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[11px] uppercase font-bold mb-2.5 tracking-wider text-slate-500">
                  Current/Target Degree
                </label>
                <div className="relative">
                  <i className="fas fa-graduation-cap absolute left-4 top-4 text-slate-400" />
                  <input
                    type="text"
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="e.g. BS Computer Science"
                    className="w-full pl-11 pr-4 py-3.5 bg-slate-50 font-medium border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[var(--accent)]/10 focus:border-[var(--accent)] transition-all outline-none text-slate-900 text-sm"
                    style={{ "--accent": "#800020" }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] uppercase font-bold mb-2.5 tracking-wider text-slate-500">
                  Specialization Area
                </label>
                <div className="relative">
                  <i className="fas fa-microchip absolute left-4 top-4 text-slate-400" />
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. AI Security"
                    className="w-full pl-11 pr-4 py-3.5 bg-slate-50 font-medium border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[var(--accent)]/10 focus:border-[var(--accent)] transition-all outline-none text-slate-900 text-sm"
                  />
                </div>
              </div>
            </div>
            <button
              onClick={analyzePath}
              disabled={loading}
              className="w-full mt-6 btn-grad text-white py-4 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center space-x-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span>Generate Intelligence Report</span>
              <i className="fas fa-arrow-right text-xs" />
            </button>
          </section>

          {/* History */}
          {history.length > 0 && (
            <section className="mb-10">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Recent Analyses
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {history.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => applyAndAnalyze(item.degree, item.area)}
                    className="text-left p-3.5 rounded-xl border border-slate-100 bg-white hover:border-[#800020]/20 shadow-[0_2px_8px_rgba(0,0,0,0.01)] transition-all flex justify-between items-center group w-full"
                  >
                    <div className="truncate pr-2">
                      <span className="text-xs font-bold text-slate-800 block truncate">
                        {item.degree}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium block truncate">
                        {item.area}
                      </span>
                    </div>
                    <i className="fas fa-chevron-right text-[9px] text-slate-300 group-hover:text-[#800020] shrink-0 transition-colors" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Loading */}
          {loading && (
            <div className="py-16 text-center">
              <div className="relative inline-block">
                <div
                  className="w-12 h-12 border-4 border-slate-200 rounded-full animate-spin"
                  style={{ borderTopColor: "var(--accent)" }}
                />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-400 animate-pulse">
                Syncing with LLM Clusters...
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="py-8 text-center text-red-500 font-medium">
              {error}
            </div>
          )}

          {/* Output */}
          {data && !loading && (
            <div>
              {/* Tabs */}
              <div className="flex space-x-1 bg-slate-200/60 p-1 rounded-xl mb-6 w-fit">
                <button
                  onClick={() => setActiveTab("academic")}
                  className={`tab-btn py-2.5 px-6 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
                    activeTab === "academic" ? "tab-active" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <i className="fas fa-book-open mr-2" />
                  Academic
                </button>
                <button
                  onClick={() => setActiveTab("professional")}
                  className={`tab-btn py-2.5 px-6 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
                    activeTab === "professional" ? "tab-active" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <i className="fas fa-briefcase mr-2" />
                  Professional
                </button>
              </div>

              {/* Academic Tab */}
              {activeTab === "academic" && (
                <div className="glass-card rounded-2xl p-8 border-l-4 fade-content" style={{ borderLeftColor: "var(--accent)" }}>
                  <div className="flex items-center space-x-4 border-b border-slate-100 pb-5 mb-8">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center"
                      style={{
                        background: "#fdf2f4",
                        border: "1px solid #fbdbe1",
                        color: "var(--accent)",
                      }}
                    >
                      <i className="fas fa-university text-base" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 tracking-tight">
                        Academic Profile
                      </h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">
                        Predictive educational path parameters
                      </p>
                    </div>
                  </div>
                  <ContentBlock blocks={academicBlocks} />
                </div>
              )}

              {/* Professional Tab */}
              {activeTab === "professional" && (
                <div
                  className="glass-card rounded-2xl p-8 border-l-4 fade-content"
                  style={{ borderLeftColor: "var(--primary)" }}
                >
                  <div className="flex items-center space-x-3.5 border-b border-slate-50 pb-4 mb-6">
                    <div className="w-9 h-9 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center text-slate-800 shadow-sm">
                      <i className="fas fa-briefcase text-xs" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 tracking-tight">
                        Professional Matrix
                      </h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">
                        Strategic market deployment trajectory benchmarks
                      </p>
                    </div>
                  </div>

                  <ContentBlock blocks={careerBlocks} />

                  {/* Skill Gap */}
                  {skillGap.length > 0 && (
                    <div
                      className="mt-8 p-6 rounded-xl text-white shadow-sm"
                      style={{
                        background:
                          "linear-gradient(to bottom right, #2a000a, #5c0017)",
                      }}
                    >
                      <h4 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2 text-red-200/80">
                        <i className="fas fa-bolt" /> Actionable Skill Gap
                        Target Checklist
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-medium">
                        {skillGap.map((skill, i) => (
                          <div
                            key={i}
                            className="flex items-center space-x-3 bg-white/10 rounded-lg px-4 py-2.5 border border-white/5"
                          >
                            <i className="far fa-square text-red-300 text-xs" />
                            <span>
                              {skill
                                .toLowerCase()
                                .replace(/\b\w/g, (s) => s.toUpperCase())}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Salary Chart */}
                  <div className="mt-8 p-5 bg-slate-50 border border-slate-100/70 rounded-xl">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                      Compensation Trajectory Benchmarks (USD)
                    </h4>
                    <div className="h-60">
                      <Bar data={chartData} options={chartOptions} />
                    </div>
                  </div>

                  {/* Live Jobs Table */}
                  {jobs.length > 0 && (
                    <div className="mt-10 pt-8 border-t border-slate-100">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-5">
                        Live Sector Placements
                      </h4>
                      <div className="overflow-hidden border border-slate-100 rounded-xl bg-white shadow-[0_4px_20px_rgba(0,0,0,0.01)]">
                        <table className="min-w-full divide-y divide-slate-100 text-left">
                          <thead className="bg-slate-50/70 text-xs font-bold text-slate-400 uppercase tracking-wider">
                            <tr>
                              <th className="px-6 py-4">Position Role</th>
                              <th className="px-6 py-4">Institution</th>
                              <th className="px-6 py-4 text-right">Access</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                            {jobs.map((job, i) => (
                              <tr
                                key={i}
                                className="hover:bg-slate-50/50 transition-colors"
                              >
                                <td className="px-5 py-4 font-bold text-slate-900">
                                  {job.title}
                                </td>
                                <td className="px-5 py-4 text-slate-500 font-medium">
                                  {job.company}{" "}
                                  <span className="text-slate-300 px-1">
                                    •
                                  </span>{" "}
                                  {job.location}
                                </td>
                                <td className="px-5 py-4 text-right">
                                  <a
                                    href={job.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center text-sm font-bold hover:underline"
                                    style={{ color: "var(--accent)" }}
                                  >
                                    View{" "}
                                    <i className="fas fa-arrow-up-right-from-square ml-1.5 text-xs" />
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
