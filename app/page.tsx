"use client";

import { useState } from "react";
import { TEST_CASES, scoreResult } from "@/lib/test-cases";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  FileText,
  Code2,
  Eye,
  EyeOff,
  Trophy,
  Zap,
} from "lucide-react";

type TestRow = {
  label: string;
  expectedDecision: string;
  gotDecision: string;
  expectedEvidence: string[];
  gotEvidence: string[];
  decisionPts: number;
  evidencePts: number;
  total: number;
};

type AuditDocument = {
  id: string;
  text: string;
};

type ParsedInput = {
  case_id?: string;
  question?: string;
  documents?: AuditDocument[];
};

type AuditResult = {
  decision: "eligible" | "ineligible" | "insufficient_info";
  evidence: string[];
  reasoning?: string;
  _docs?: AuditDocument[];
};

export default function Home() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [inputMode, setInputMode] = useState<"visual" | "json">("visual");
  const [jsonInput, setJsonInput] = useState(
    JSON.stringify(
      {
        case_id: TEST_CASES[0].case_id,
        question: TEST_CASES[0].question,
        documents: TEST_CASES[0].documents,
      },
      null,
      2
    )
  );
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [testRows, setTestRows] = useState<TestRow[]>([]);
  const [runningSuite, setRunningSuite] = useState(false);

  const safeParsed = (() => {
    try {
      return JSON.parse(jsonInput) as ParsedInput;
    } catch {
      return null;
    }
  })();

  const loadPreset = (idx: number) => {
    setSelectedIdx(idx);
    const tc = TEST_CASES[idx];
    setJsonInput(
      JSON.stringify(
        { case_id: tc.case_id, question: tc.question, documents: tc.documents },
        null,
        2
      )
    );
    setResult(null);
    setError("");
  };

  const runAudit = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const parsed = JSON.parse(jsonInput) as ParsedInput;
      const res = await fetch("/api/context-war?debug=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = await res.json() as AuditResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "API error");
      setResult({ ...data, _docs: parsed.documents || [] });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Invalid JSON");
    } finally {
      setLoading(false);
    }
  };

  const runAllTests = async () => {
    setRunningSuite(true);
    const rows: TestRow[] = [];
    for (const tc of TEST_CASES) {
      const res = await fetch("/api/context-war", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: tc.case_id,
          question: tc.question,
          documents: tc.documents,
        }),
      });
      const data = await res.json() as AuditResult;
      const scored = scoreResult(
        data.decision,
        data.evidence || [],
        tc.expectedDecision,
        tc.expectedEvidence
      );
      rows.push({
        label: tc.label,
        expectedDecision: tc.expectedDecision,
        gotDecision: data.decision,
        expectedEvidence: tc.expectedEvidence,
        gotEvidence: data.evidence || [],
        decisionPts: scored.decisionPts,
        evidencePts: scored.evidencePts,
        total: scored.total,
      });
    }
    setTestRows(rows);
    setRunningSuite(false);
  };

  const copyJson = () => {
    if (!result) return;
    navigator.clipboard.writeText(
      JSON.stringify({ decision: result.decision, evidence: result.evidence }, null, 2)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const decisionMeta = (d: string) => {
    if (d === "eligible")
      return {
        label: "ELIGIBLE",
        classes: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
        glow: "shadow-emerald-500/10",
        icon: <CheckCircle2 className="w-5 h-5" />,
      };
    if (d === "ineligible")
      return {
        label: "INELIGIBLE",
        classes: "bg-rose-500/15 text-rose-300 border-rose-500/40",
        glow: "shadow-rose-500/10",
        icon: <XCircle className="w-5 h-5" />,
      };
    return {
      label: "INSUFFICIENT INFO",
      classes: "bg-amber-500/15 text-amber-300 border-amber-500/40",
      glow: "shadow-amber-500/10",
      icon: <AlertTriangle className="w-5 h-5" />,
    };
  };

  const avgScore =
    testRows.length > 0
      ? Math.round((testRows.reduce((s, r) => s + r.total, 0) / testRows.length) * 10) / 10
      : null;

  return (
    <main className="min-h-screen bg-[#090B14] text-slate-100 selection:bg-indigo-500/30">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-indigo-600/15 blur-[120px]" />
        <div className="absolute top-20 right-0 w-[400px] h-[400px] rounded-full bg-violet-600/10 blur-[120px]" />
      </div>

      <div className="relative max-w-7xl mx-auto px-5 py-8 md:px-10 space-y-7">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight bg-gradient-to-r from-white via-indigo-100 to-slate-300 bg-clip-text text-transparent">
                  Context War Auditor
                </h1>
                <p className="text-xs md:text-sm text-slate-400">
                  Authority-aware placement eligibility engine · Minimal 1–5 document proof
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              POST /api/context-war
            </span>
          </div>
        </header>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            Select Test Scenario
          </p>
          <div className="flex flex-wrap gap-2">
            {TEST_CASES.map((tc, i) => (
              <button
                key={tc.case_id}
                onClick={() => loadPreset(i)}
                className={`text-xs font-medium px-3.5 py-2 rounded-xl border transition-all duration-150 ${
                  selectedIdx === i
                    ? "bg-indigo-500 text-white border-indigo-400 shadow-lg shadow-indigo-500/25"
                    : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:border-white/20"
                }`}
              >
                {tc.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white/[0.03] backdrop-blur-md border border-white/10 rounded-2xl p-5 flex flex-col gap-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                Evidence Packet
              </h2>
              <div className="flex items-center bg-black/40 p-1 rounded-lg border border-white/10">
                <button
                  onClick={() => setInputMode("visual")}
                  className={`text-xs px-2.5 py-1 rounded-md flex items-center gap-1 transition ${
                    inputMode === "visual"
                      ? "bg-indigo-500 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" /> Visual
                </button>
                <button
                  onClick={() => setInputMode("json")}
                  className={`text-xs px-2.5 py-1 rounded-md flex items-center gap-1 transition ${
                    inputMode === "json"
                      ? "bg-indigo-500 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" /> JSON
                </button>
              </div>
            </div>

            {inputMode === "visual" && safeParsed ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-300 font-semibold mb-1">
                    Question · {safeParsed.case_id}
                  </p>
                  <p className="text-sm font-medium text-white">{safeParsed.question}</p>
                </div>

                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {(safeParsed.documents || []).map((doc) => {
                    const isCited = result?.evidence?.includes(doc.id);
                    const isIgnored = result && !isCited;
                    return (
                      <div
                        key={doc.id}
                        className={`p-3 rounded-xl border text-xs transition-all ${
                          isCited
                            ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-100"
                            : isIgnored
                            ? "bg-white/[0.02] border-white/5 text-slate-500 opacity-75"
                            : "bg-white/[0.04] border-white/10 text-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className={`font-mono font-bold mr-2 px-1.5 py-0.5 rounded text-[11px] ${
                                isCited
                                  ? "bg-emerald-500/25 text-emerald-200"
                                  : "bg-white/10 text-indigo-300"
                              }`}
                            >
                              {doc.id}
                            </span>
                            <span>{doc.text}</span>
                          </div>
                          {isCited && (
                            <span className="shrink-0 text-[10px] font-semibold uppercase text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Cited
                            </span>
                          )}
                          {isIgnored && (
                            <span className="shrink-0 text-[10px] font-semibold uppercase text-slate-500 flex items-center gap-1">
                              <EyeOff className="w-3 h-3" /> Ignored
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                rows={15}
                className="w-full font-mono text-xs bg-black/60 text-indigo-100 p-4 rounded-xl border border-white/10 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            )}

            <div className="flex gap-3 pt-1">
              <button
                onClick={runAudit}
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 text-white font-semibold text-sm py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 transition disabled:opacity-50"
              >
                {loading ? (
                  <Sparkles className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                {loading ? "Auditing Packet..." : "Audit Eligibility"}
              </button>
              <button
                onClick={runAllTests}
                disabled={runningSuite}
                className="bg-white/5 hover:bg-white/10 text-slate-100 border border-white/15 font-medium text-sm py-3 px-4 rounded-xl flex items-center gap-2 transition disabled:opacity-50"
              >
                <Zap className="w-4 h-4 text-amber-400" />
                {runningSuite ? "Testing..." : "Run 6 Tests"}
              </button>
            </div>
            {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}
          </section>

          <section className="lg:col-span-6 bg-white/[0.03] backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col">
            {!result ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 min-h-[360px] text-slate-500">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                  <Sparkles className="w-7 h-7 text-indigo-400/70" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-300">Ready to Audit</p>
                  <p className="text-xs max-w-xs">
                    Click &quot;Audit Eligibility&quot; to run authority resolution and extract the smallest proof set (1–5 records).
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {(() => {
                    const meta = decisionMeta(result.decision);
                    return (
                      <span
                        className={`inline-flex items-center gap-2 text-sm font-bold tracking-wide px-4 py-2 rounded-full border shadow-lg ${meta.classes} ${meta.glow}`}
                      >
                        {meta.icon}
                        {meta.label}
                      </span>
                    );
                  })()}
                  <button
                    onClick={copyJson}
                    className="text-xs inline-flex items-center gap-1.5 text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 rounded-lg transition"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copied ? "Copied!" : "Copy API JSON"}
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                      Minimal Proof Citations
                    </h3>
                    <span className="text-xs font-mono text-indigo-300">
                      {result.evidence.length} / 5 docs
                    </span>
                  </div>
                  <div className="space-y-2">
                    {result.evidence.map((id) => {
                      const doc = (result._docs || []).find((d) => d.id === id);
                      return (
                        <div
                          key={id}
                          className="p-3 rounded-xl bg-gradient-to-r from-indigo-500/15 to-violet-500/10 border border-indigo-500/30 text-xs flex items-start gap-2.5"
                        >
                          <span className="font-mono font-bold text-indigo-200 bg-indigo-500/30 px-2 py-0.5 rounded">
                            {id}
                          </span>
                          <span className="text-slate-100 leading-relaxed">
                            {doc?.text || "Document text unavailable"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {result.reasoning && (
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white mr-1.5">Audit Trace:</span>
                    {result.reasoning}
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">
                    Strict Endpoint Response
                  </p>
                  <pre className="text-xs font-mono bg-black/70 text-emerald-300 p-4 rounded-xl border border-white/10 overflow-x-auto">
                    {JSON.stringify(
                      { decision: result.decision, evidence: result.evidence },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>
            )}
          </section>
        </div>

        {testRows.length > 0 && (
          <section className="bg-white/[0.03] backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                Live Benchmark Results (100-pt formula)
              </h2>
              {avgScore !== null && (
                <span className="text-sm font-bold px-3.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-500/40">
                  Average: {avgScore} / 100
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-white/10 text-slate-400 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 pr-4">Scenario</th>
                    <th className="py-2.5 pr-4">Decision</th>
                    <th className="py-2.5 pr-4">Cited vs Expected</th>
                    <th className="py-2.5 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {testRows.map((r) => (
                    <tr key={r.label} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-medium text-white">{r.label}</td>
                      <td className="py-3 pr-4 font-mono">
                        <span
                          className={
                            r.gotDecision === r.expectedDecision
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }
                        >
                          {r.gotDecision}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-300">
                        [{r.gotEvidence.join(", ")}]{" "}
                        <span className="text-slate-500">
                          / [{r.expectedEvidence.join(", ")}]
                        </span>
                      </td>
                      <td className="py-3 text-right font-bold text-indigo-300">
                        {r.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
