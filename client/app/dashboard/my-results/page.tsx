"use client";

import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import { exportExamToPdf, type ExportQuestion } from "@/lib/exportExamPdf";

interface ResultsUser {
  name: string;
  email: string;
  role: string;
}

interface ResultExam {
  _id: string;
  title?: string;
  passingScore?: number;
  totalMarks?: number;
  showResult?: boolean;
  allowQuestionPaperPdf?: boolean;
  is_mock?: boolean;
  isMockExam?: boolean;
}

interface ExamResult {
  _id: string;
  examId?: ResultExam | null;
  createdAt: string;
  score?: number | null;
  isPassed?: boolean | null;
}

type StatusFilter = "all" | "passed" | "failed" | "pending";

const formatIST = (date?: string | null) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "N/A";
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(ist.getUTCDate())}/${pad(ist.getUTCMonth() + 1)}/${ist.getUTCFullYear()}, ${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
};

function AlertIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function ClipboardIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
  );
}

function CheckCircleIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function XCircleIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function ClockIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function LockIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  );
}

function ChartBarIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}

function ArrowRightIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );
}

function DownloadIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  );
}

export default function MyResults() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [user, setUser] = useState<ResultsUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const handleDownloadQuestionPaper = async (examId: string) => {
    setError(null);
    setDownloadingPdfId(examId);
    try {
      const res = await axios.get<{
        success: boolean;
        message?: string;
        exam?: {
          title: string;
          description?: string;
          totalMarks: number;
          passingScore: number;
          duration?: number;
          questions: ExportQuestion[];
        };
      }>(`${API_URL}/api/exam/${examId}/question-paper-pdf`, {
        withCredentials: true,
      });
      if (res.data.success && res.data.exam) {
        exportExamToPdf({
          title: res.data.exam.title,
          description: res.data.exam.description,
          totalMarks: res.data.exam.totalMarks,
          passingScore: res.data.exam.passingScore,
          duration: res.data.exam.duration,
          questions: res.data.exam.questions,
          includeAnswers: false,
        });
      } else {
        setError(res.data.message || "Unable to download question paper PDF.");
      }
    } catch (err) {
      if (axios.isAxiosError<{ message?: string }>(err)) {
        setError(err.response?.data?.message || "Question paper PDF download is not enabled for this exam.");
      } else {
        setError("Failed to download question paper PDF.");
      }
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const fetchResults = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const userRes = await axios.get<{ success: boolean; user: ResultsUser }>(
        `${API_URL}/api/auth/me`,
        { withCredentials: true }
      );
      if (!userRes.data.success) {
        router.push("/");
        return;
      }
      setUser(userRes.data.user);

      try {
        const resultsRes = await axios.get<{ success: boolean; results: ExamResult[]; message?: string }>(
          `${API_URL}/api/exam/my-results/all`,
          { withCredentials: true }
        );
        if (resultsRes.data.success) {
          setResults(resultsRes.data.results || []);
        } else {
          setError(resultsRes.data.message || "Failed to load your results.");
        }
      } catch (err) {
        if (axios.isAxiosError<{ message?: string }>(err)) {
          if (err.response?.status === 401) {
            router.push("/");
            return;
          }
          setError(err.response?.data?.message || "Failed to load your results. Please try again.");
        } else {
          setError("Failed to load your results. Please try again.");
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        router.push("/");
        return;
      }
      setError("Unable to verify your session. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  if (loading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center border border-zinc-200 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertIcon className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">Unable to Load Page</h2>
          <p className="text-sm text-zinc-500 mb-6">{error || "Please sign in to view your results."}</p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={fetchResults}
              className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="px-5 py-2.5 bg-zinc-100 text-zinc-700 rounded-xl font-bold text-sm hover:bg-zinc-200 transition-all"
            >
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  const getRowMeta = (result: ExamResult) => {
    const exam = result.examId;
    const canView =
      !!exam &&
      !!(
        exam.showResult ||
        user.role === "admin" ||
        user.role === "trainer" ||
        exam.is_mock ||
        exam.isMockExam
      );
    const hasScore = canView && result.score !== null && result.score !== undefined;
    const hasStatus = canView && result.isPassed !== null && result.isPassed !== undefined;
    const statusKey: Exclude<StatusFilter, "all"> | "deleted" = !exam
      ? "deleted"
      : hasStatus
      ? result.isPassed
        ? "passed"
        : "failed"
      : "pending";
    return { exam, canView, hasScore, hasStatus, statusKey };
  };

  // Summary counts computed strictly from visible fields (hidden results stay in Pending)
  const summary = results.reduce(
    (acc, result) => {
      const { statusKey } = getRowMeta(result);
      acc.total += 1;
      if (statusKey === "passed") acc.passed += 1;
      else if (statusKey === "failed") acc.failed += 1;
      else if (statusKey === "pending") acc.pending += 1;
      return acc;
    },
    { total: 0, passed: 0, failed: 0, pending: 0 }
  );

  const filteredResults = results.filter((result) => {
    if (statusFilter === "all") return true;
    return getRowMeta(result).statusKey === statusFilter;
  });

  const statCards: Array<{
    key: StatusFilter;
    label: string;
    value: number;
    hint: string;
    icon: React.ReactNode;
    cardStyle: string;
    activeRing: string;
    iconStyle: string;
    valueStyle: string;
  }> = [
    {
      key: "all",
      label: "Total Exams",
      value: summary.total,
      hint: "All submissions",
      icon: <ClipboardIcon className="w-5 h-5" />,
      cardStyle: "bg-white border-zinc-200 hover:border-blue-300",
      activeRing: "ring-2 ring-blue-500/20 border-blue-500",
      iconStyle: "bg-blue-50 text-blue-600 border border-blue-100",
      valueStyle: "text-zinc-900",
    },
    {
      key: "passed",
      label: "Passed",
      value: summary.passed,
      hint: "Published results",
      icon: <CheckCircleIcon className="w-5 h-5" />,
      cardStyle: "bg-white border-zinc-200 hover:border-emerald-300",
      activeRing: "ring-2 ring-emerald-500/20 border-emerald-500",
      iconStyle: "bg-emerald-50 text-emerald-600 border border-emerald-100",
      valueStyle: "text-emerald-700",
    },
    {
      key: "failed",
      label: "Failed",
      value: summary.failed,
      hint: "Published results",
      icon: <XCircleIcon className="w-5 h-5" />,
      cardStyle: "bg-white border-zinc-200 hover:border-rose-300",
      activeRing: "ring-2 ring-rose-500/20 border-rose-500",
      iconStyle: "bg-rose-50 text-rose-600 border border-rose-100",
      valueStyle: "text-rose-700",
    },
    {
      key: "pending",
      label: "Pending",
      value: summary.pending,
      hint: "Awaiting release",
      icon: <ClockIcon className="w-5 h-5" />,
      cardStyle: "bg-white border-zinc-200 hover:border-amber-300",
      activeRing: "ring-2 ring-amber-500/20 border-amber-500",
      iconStyle: "bg-amber-50 text-amber-600 border border-amber-100",
      valueStyle: "text-amber-700",
    },
  ];

  return (
    <div className="h-screen overflow-hidden bg-white font-sans flex flex-col">
      <Navbar user={user} />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar role={user.role} />

        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-6xl mx-auto w-full">
          <header className="mb-6 md:mb-8">
            <h1 className="text-2xl md:text-3xl font-extrabold text-zinc-900 tracking-tight">My Results</h1>
            <p className="text-zinc-500 mt-1.5 text-sm md:text-base">
              View your past exam performances, status summary, and published answer keys.
            </p>
          </header>

          {error && (
            <div className="mb-6 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertIcon className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </span>
              <button
                type="button"
                onClick={fetchResults}
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-zinc-100 shadow-sm">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
              <p className="text-sm font-medium text-zinc-500">Loading your results...</p>
            </div>
          ) : results.length === 0 ? (
            !error && (
              <div className="bg-white rounded-3xl p-10 md:p-12 text-center border border-zinc-200/80 shadow-sm">
                <div className="w-16 h-16 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto mb-4">
                  <ChartBarIcon className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-zinc-900 mb-2">No Results Found</h3>
                <p className="text-zinc-500 text-sm md:text-base">
                  You haven&apos;t completed any exams yet.
                </p>
              </div>
            )
          ) : (
            <>
              {/* Clickable Summary Cards */}
              <section
                aria-label="Results summary"
                className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6"
              >
                {statCards.map((card) => {
                  const isActive = statusFilter === card.key;
                  return (
                    <button
                      type="button"
                      key={card.key}
                      onClick={() =>
                        setStatusFilter((prev) =>
                          prev === card.key && card.key !== "all" ? "all" : card.key
                        )
                      }
                      aria-pressed={isActive}
                      className={`text-left rounded-2xl border p-4 sm:p-5 transition-all shadow-sm hover:shadow-md ${card.cardStyle} ${
                        isActive ? card.activeRing : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                          {card.label}
                        </span>
                        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.iconStyle}`}>
                          {card.icon}
                        </span>
                      </div>
                      <p className={`text-2xl sm:text-3xl font-black tabular-nums leading-none ${card.valueStyle}`}>
                        {card.value}
                      </p>
                      <p className="text-xs text-zinc-400 font-medium mt-2">{card.hint}</p>
                    </button>
                  );
                })}
              </section>

              {/* Active filter status bar */}
              {statusFilter !== "all" && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1">
                  <p className="text-xs sm:text-sm text-zinc-500 font-medium">
                    Showing <span className="font-bold text-zinc-900 tabular-nums">{filteredResults.length}</span>{" "}
                    of <span className="tabular-nums">{results.length}</span>{" "}
                    <span className="capitalize font-semibold text-zinc-700">{statusFilter}</span> results
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    Show all results
                  </button>
                </div>
              )}

              {filteredResults.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 text-center border border-zinc-200/80 shadow-sm">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto mb-3">
                    <ClipboardIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 mb-1">
                    No {statusFilter} results
                  </h3>
                  <p className="text-sm text-zinc-500 mb-4">
                    Select another status card or clear the filter to view all submissions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    className="px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold hover:bg-zinc-800 transition-colors"
                  >
                    Show All Results
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block bg-white rounded-3xl shadow-sm border border-zinc-200/80 overflow-hidden">
                    <div className="max-w-full overflow-x-auto">
                      <table className="w-full min-w-[700px] text-left border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 text-zinc-500 text-xs uppercase tracking-wider">
                            <th className="p-4 font-semibold border-b border-zinc-200">Exam Title</th>
                            <th className="p-4 font-semibold border-b border-zinc-200">Date Taken (IST)</th>
                            <th className="p-4 font-semibold border-b border-zinc-200">Score</th>
                            <th className="p-4 font-semibold border-b border-zinc-200">Status</th>
                            <th className="p-4 font-semibold border-b border-zinc-200 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {filteredResults.map((result) => {
                            const { exam, canView, hasScore, hasStatus } = getRowMeta(result);

                            return (
                              <tr key={result._id} className="hover:bg-zinc-50/60 transition-colors">
                                <td className="p-4">
                                  <p className="font-bold text-zinc-900 break-words">
                                    {!exam ? "Deleted Exam" : exam.title || "Untitled Exam"}
                                  </p>
                                  <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                                    {!exam
                                      ? "This exam is no longer available"
                                      : `Passing Score: ${exam.passingScore ?? "N/A"}`}
                                  </p>
                                </td>
                                <td className="p-4 text-zinc-600 text-sm whitespace-nowrap tabular-nums">
                                  {formatIST(result.createdAt)}
                                </td>
                                <td className="p-4 font-mono font-bold text-zinc-900 whitespace-nowrap tabular-nums">
                                  {!exam ? (
                                    <span className="text-xs font-semibold text-zinc-400 font-sans">N/A</span>
                                  ) : hasScore ? (
                                    <>
                                      {result.score}
                                      {exam.totalMarks !== undefined && exam.totalMarks !== null && (
                                        <span className="text-zinc-400 text-xs font-sans"> / {exam.totalMarks}</span>
                                      )}
                                    </>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-sans">
                                      <LockIcon className="w-3 h-3" />
                                      Hidden
                                    </span>
                                  )}
                                </td>
                                <td className="p-4 whitespace-nowrap">
                                  {!exam ? (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-zinc-100 text-zinc-500">
                                      Unavailable
                                    </span>
                                  ) : hasStatus ? (
                                    <span
                                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                                        result.isPassed
                                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                          : "bg-rose-50 text-rose-700 border border-rose-200"
                                      }`}
                                    >
                                      {result.isPassed ? (
                                        <CheckCircleIcon className="w-3.5 h-3.5" />
                                      ) : (
                                        <XCircleIcon className="w-3.5 h-3.5" />
                                      )}
                                      {result.isPassed ? "PASSED" : "FAILED"}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                      <ClockIcon className="w-3.5 h-3.5" />
                                      Pending Release
                                    </span>
                                  )}
                                </td>
                                <td className="p-4 text-right whitespace-nowrap">
                                  {!exam ? (
                                    <span className="text-xs text-zinc-400 font-medium">Unavailable</span>
                                  ) : (
                                    <div className="inline-flex flex-col items-end gap-2">
                                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                        {Boolean(exam.allowQuestionPaperPdf) && (
                                          <button
                                            type="button"
                                            onClick={() => handleDownloadQuestionPaper(exam._id)}
                                            disabled={downloadingPdfId === exam._id}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-zinc-100 text-zinc-700 border border-zinc-200 rounded-xl font-bold text-xs hover:bg-zinc-900 hover:text-white hover:border-zinc-900 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                                          >
                                            {downloadingPdfId === exam._id ? (
                                              <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                            ) : (
                                              <DownloadIcon className="w-3.5 h-3.5" />
                                            )}
                                            <span>Download Question Paper PDF</span>
                                          </button>
                                        )}
                                        {canView ? (
                                          <button
                                            type="button"
                                            onClick={() => router.push(`/dashboard/my-results/${exam._id}`)}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl font-bold text-xs hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                          >
                                            <span>Review Answers</span>
                                            <ArrowRightIcon className="w-3.5 h-3.5" />
                                          </button>
                                        ) : (
                                          <span
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 text-zinc-600 rounded-xl font-semibold text-xs cursor-not-allowed"
                                            title="Your instructor has not published results yet"
                                          >
                                            <LockIcon className="w-3.5 h-3.5" />
                                            Results Pending
                                          </span>
                                        )}
                                      </div>
                                      {!canView && (
                                        <span className="text-[11px] text-zinc-400">
                                          Awaiting instructor release
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Card Layout */}
                  <div className="md:hidden space-y-4">
                    {filteredResults.map((result) => {
                      const { exam, canView, hasScore, hasStatus } = getRowMeta(result);

                      return (
                        <div
                          key={result._id}
                          className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="font-bold text-zinc-900 break-words">
                                {!exam ? "Deleted Exam" : exam.title || "Untitled Exam"}
                              </h3>
                              <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                                {!exam
                                  ? "This exam is no longer available"
                                  : `Passing Score: ${exam.passingScore ?? "N/A"}`}
                              </p>
                            </div>
                            {!exam ? (
                              <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-500">
                                Unavailable
                              </span>
                            ) : hasStatus ? (
                              <span
                                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  result.isPassed
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}
                              >
                                {result.isPassed ? (
                                  <CheckCircleIcon className="w-3 h-3" />
                                ) : (
                                  <XCircleIcon className="w-3 h-3" />
                                )}
                                {result.isPassed ? "PASSED" : "FAILED"}
                              </span>
                            ) : (
                              <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                <ClockIcon className="w-3 h-3" />
                                Pending
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100 text-xs">
                            <div>
                              <p className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">
                                Date Taken (IST)
                              </p>
                              <p className="text-zinc-700 font-medium mt-0.5 tabular-nums">
                                {formatIST(result.createdAt)}
                              </p>
                            </div>
                            <div>
                              <p className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">
                                Score
                              </p>
                              <p className="text-zinc-900 font-bold font-mono mt-0.5 tabular-nums">
                                {!exam ? (
                                  <span className="font-sans text-zinc-400">N/A</span>
                                ) : hasScore ? (
                                  <>
                                    {result.score}
                                    {exam.totalMarks !== undefined && exam.totalMarks !== null && (
                                      <span className="text-zinc-400 font-sans font-normal">
                                        {" "}
                                        / {exam.totalMarks}
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-sans text-amber-700">
                                    <LockIcon className="w-3 h-3" />
                                    Hidden
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="pt-1 space-y-2">
                            {!exam ? (
                              <span className="block text-center text-xs text-zinc-400 py-2 bg-zinc-50 rounded-xl">
                                Result details unavailable
                              </span>
                            ) : (
                              <>
                                {canView ? (
                                  <button
                                    type="button"
                                    onClick={() => router.push(`/dashboard/my-results/${exam._id}`)}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-50 text-blue-600 rounded-xl font-bold text-xs hover:bg-blue-600 hover:text-white transition-all"
                                  >
                                    <span>Review Answers</span>
                                    <ArrowRightIcon className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <div className="text-center py-2.5 px-3 bg-amber-50/70 border border-amber-100 rounded-xl">
                                    <p className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-800">
                                      <LockIcon className="w-3.5 h-3.5" />
                                      Results Pending Release
                                    </p>
                                    <p className="text-[11px] text-amber-700/80 mt-0.5">
                                      Scores and answers will appear once your instructor publishes them.
                                    </p>
                                  </div>
                                )}
                                {Boolean(exam.allowQuestionPaperPdf) && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadQuestionPaper(exam._id)}
                                    disabled={downloadingPdfId === exam._id}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-zinc-100 text-zinc-700 border border-zinc-200 rounded-xl font-bold text-xs hover:bg-zinc-900 hover:text-white hover:border-zinc-900 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                                  >
                                    {downloadingPdfId === exam._id ? (
                                      <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                      <DownloadIcon className="w-3.5 h-3.5" />
                                    )}
                                    <span>Download Question Paper PDF</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
