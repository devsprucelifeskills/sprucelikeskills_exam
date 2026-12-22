"use client";

import { useState, useEffect, useCallback, use } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";

interface DetailUser {
  name: string;
  email: string;
  role: string;
}

interface DetailExam {
  _id: string;
  title?: string;
  description?: string;
  totalMarks?: number;
  passingScore?: number;
  duration?: number;
  showResult?: boolean;
}

interface QuestionResult {
  displayIndex?: number;
  questionIndex: number;
  text: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  image?: string;
  studentSelectedOptionIndex: number | null;
  isCorrect: boolean;
}

interface DetailedResult {
  _id: string;
  score?: number | null;
  isPassed?: boolean | null;
  submittedAt?: string | null;
  startedAt?: string | null;
  questions?: QuestionResult[];
}

const formatIST = (date?: string | null) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "N/A";
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(ist.getUTCDate())}/${pad(ist.getUTCMonth() + 1)}/${ist.getUTCFullYear()}, ${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
};

function ArrowLeftIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  );
}

function AlertIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function LockIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  );
}

function CalendarIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function AwardIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
    </svg>
  );
}

function CheckIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function XIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function MinusIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 12h14" />
    </svg>
  );
}

function PhotoIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function DownloadIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  );
}

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const sanitizeSafeUrl = (url?: string): string => {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "";
};

const sanitizeFilename = (name?: string): string => {
  const cleaned = (name || "Exam")
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, "_");
  return cleaned || "Exam";
};

export default function ExamResultDetailPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = use(params);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<DetailUser | null>(null);
  const [exam, setExam] = useState<DetailExam | null>(null);
  const [result, setResult] = useState<DetailedResult | null>(null);
  const [showResult, setShowResult] = useState(true);
  const [filter, setFilter] = useState<"all" | "correct" | "incorrect" | "unanswered">("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setFailedImages({});
    try {
      const userRes = await axios.get<{ success: boolean; user: DetailUser }>(
        `${API_URL}/api/auth/me`,
        { withCredentials: true }
      );
      if (!userRes.data.success) {
        router.push("/");
        return;
      }
      setUser(userRes.data.user);

      try {
        const res = await axios.get<{
          success: boolean;
          showResult: boolean;
          exam?: DetailExam;
          result?: DetailedResult;
          message?: string;
        }>(`${API_URL}/api/exam/my-results/${examId}`, { withCredentials: true });
        if (res.data.success) {
          setExam(res.data.exam || null);
          setResult(res.data.result || null);
          setShowResult(Boolean(res.data.showResult));
        } else {
          setErrorMsg(res.data.message || "Unable to fetch exam result.");
        }
      } catch (err) {
        if (axios.isAxiosError<{ message?: string }>(err)) {
          if (err.response?.status === 401) {
            router.push("/");
            return;
          }
          setErrorMsg(err.response?.data?.message || "Failed to load exam result details.");
        } else {
          setErrorMsg("Failed to load exam result details.");
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        router.push("/");
        return;
      }
      setErrorMsg("Unable to verify your session. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [examId, router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading && !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50">
        <div className="w-14 h-14 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-zinc-500 font-bold text-sm tracking-wide">Loading detailed exam breakdown...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center border border-zinc-200 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertIcon className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black text-zinc-900 mb-2">Unable to Load Result</h2>
          <p className="text-sm text-zinc-500 mb-6">{errorMsg || "Please sign in to view your exam result."}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={fetchData}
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

  if (loading) {
    return (
      <div className="h-screen overflow-hidden bg-zinc-50 font-sans flex flex-col">
        <Navbar user={user} />
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <Sidebar role={user.role} />
          <main className="min-w-0 flex-1 flex flex-col items-center justify-center p-6">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-zinc-500 font-bold text-sm tracking-wide">Loading detailed exam breakdown...</p>
          </main>
        </div>
      </div>
    );
  }

  // Dedicated error screen
  if (errorMsg) {
    return (
      <div className="h-screen overflow-hidden bg-zinc-50 font-sans flex flex-col">
        <Navbar user={user} />
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <Sidebar role={user.role} />
          <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-10 max-w-4xl mx-auto w-full">
            <Link
              href="/dashboard/my-results"
              className="inline-flex items-center gap-2 text-sm font-bold text-zinc-500 hover:text-blue-600 transition-colors mb-6"
            >
              <ArrowLeftIcon className="w-4 h-4" />
              <span>Back to My Results</span>
            </Link>

            <div className="bg-white rounded-3xl p-8 md:p-14 text-center border border-red-200/80 shadow-sm">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-red-100">
                <AlertIcon className="w-8 h-8" />
              </div>
              <h2 className="text-2xl md:text-3xl font-black text-zinc-900 tracking-tight mb-3">
                Unable to Load Result
              </h2>
              <p className="text-zinc-600 text-sm md:text-base max-w-md mx-auto leading-relaxed mb-8 break-words">
                {errorMsg}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={fetchData}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all shadow-md"
                >
                  Retry
                </button>
                <Link
                  href="/dashboard/my-results"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-zinc-900 text-white rounded-xl font-bold text-sm hover:bg-zinc-800 transition-all shadow-md"
                >
                  Return to Results List
                </Link>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // When results are pending/hidden by instructor
  if (!showResult || !result?.questions) {
    return (
      <div className="h-screen overflow-hidden bg-zinc-50 font-sans flex flex-col">
        <Navbar user={user} />
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <Sidebar role={user.role} />
          <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-10 max-w-4xl mx-auto w-full">
            <Link
              href="/dashboard/my-results"
              className="inline-flex items-center gap-2 text-sm font-bold text-zinc-500 hover:text-blue-600 transition-colors mb-6"
            >
              <ArrowLeftIcon className="w-4 h-4" />
              <span>Back to My Results</span>
            </Link>

            <div className="bg-white rounded-3xl p-8 md:p-14 text-center border border-zinc-200/80 shadow-sm">
              <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-amber-100">
                <LockIcon className="w-8 h-8" />
              </div>
              <h2 className="text-2xl md:text-3xl font-black text-zinc-900 tracking-tight mb-3">
                Results Not Yet Released
              </h2>
              <p className="text-zinc-500 text-sm md:text-base max-w-md mx-auto leading-relaxed mb-6 break-words">
                Your instructor has not yet published the question-by-question breakdown and correct answers for{" "}
                <span className="font-bold text-zinc-800">{exam?.title || "this exam"}</span>.
              </p>

              {result && (
                <div className="inline-block w-full max-w-md bg-zinc-50 border border-zinc-200 rounded-2xl px-6 py-4 mb-8 text-left">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                    <div>
                      <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Submission (IST)</p>
                      <p className="text-sm font-bold text-zinc-800 mt-0.5 tabular-nums">
                        {result.submittedAt ? formatIST(result.submittedAt) : "Recorded"}
                      </p>
                    </div>
                    <div className="hidden sm:block h-8 w-px bg-zinc-200" />
                    <div className="sm:hidden h-px w-full bg-zinc-200" />
                    <div>
                      <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Score &amp; Answers</p>
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider mt-0.5 bg-amber-100 text-amber-800">
                        Pending Release
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <Link
                  href="/dashboard/my-results"
                  className="inline-flex items-center gap-2 px-8 py-3.5 bg-zinc-900 text-white rounded-xl font-bold text-sm hover:bg-blue-600 transition-all shadow-md"
                >
                  Return to Results List
                </Link>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const questions: QuestionResult[] = result.questions || [];
  const totalQuestions = questions.length;
  const correctCount = questions.filter((q) => q.isCorrect).length;
  const unansweredCount = questions.filter(
    (q) => q.studentSelectedOptionIndex === null || q.studentSelectedOptionIndex === undefined
  ).length;
  const incorrectCount = totalQuestions - correctCount - unansweredCount;

  const totalMarks = exam?.totalMarks ?? 0;
  const score = result.score ?? 0;
  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

  const filteredQuestions = questions.filter((q) => {
    const isUnanswered = q.studentSelectedOptionIndex === null || q.studentSelectedOptionIndex === undefined;
    if (filter === "correct") return q.isCorrect;
    if (filter === "incorrect") return !q.isCorrect && !isUnanswered;
    if (filter === "unanswered") return isUnanswered;
    return true;
  });

  const handleDownloadPdf = () => {
    if (!questions.length || downloadingPdf) return;
    setPdfNotice(null);
    setDownloadingPdf(true);

    const origin = window.location.origin;
    const logoUrl = `${origin}/spruceLogo.png`;
    const pdfTitle = `${sanitizeFilename(exam?.title)}_Questions_Review`;
    const generatedAt = formatIST(new Date().toISOString());

    const questionsHtml = questions
      .map((q, idx) => {
        const isSkipped =
          q.studentSelectedOptionIndex === null || q.studentSelectedOptionIndex === undefined;
        const studentOptionIdx = !isSkipped ? Number(q.studentSelectedOptionIndex) : null;
        const correctOptionIdx = Number(q.correctOptionIndex);
        const questionNum = q.displayIndex || idx + 1;
        const options = Array.isArray(q.options) ? q.options : [];
        const questionMarks = q.marks ?? 1;
        const safeImg = sanitizeSafeUrl(q.image);

        const statusLabel = q.isCorrect
          ? "CORRECT"
          : isSkipped
          ? "UNANSWERED"
          : "INCORRECT";
        const statusClass = q.isCorrect
          ? "badge-correct"
          : isSkipped
          ? "badge-unanswered"
          : "badge-incorrect";

        const optionsHtml = options
          .map((opt, optIdx) => {
            const letter = String.fromCharCode(65 + optIdx);
            const isStudentChoice = studentOptionIdx === optIdx;
            const isCorrectOption = correctOptionIdx === optIdx;
            const optClass =
              isStudentChoice && isCorrectOption
                ? "opt opt-correct"
                : isStudentChoice && !isCorrectOption
                ? "opt opt-incorrect"
                : isCorrectOption
                ? "opt opt-correct"
                : "opt";
            const tag =
              isStudentChoice && isCorrectOption
                ? `<span class="opt-tag tag-correct">Your Answer &amp; Correct</span>`
                : isStudentChoice && !isCorrectOption
                ? `<span class="opt-tag tag-incorrect">Your Answer</span>`
                : isCorrectOption
                ? `<span class="opt-tag tag-correct">Correct Answer</span>`
                : "";

            return `
              <div class="${optClass}">
                <div class="opt-left">
                  <span class="opt-letter">${letter}</span>
                  <span class="opt-text">${escapeHtml(opt)}</span>
                </div>
                ${tag}
              </div>
            `;
          })
          .join("");

        const yourRespText =
          isSkipped || studentOptionIdx === null
            ? "Not Attempted"
            : `Option ${String.fromCharCode(65 + studentOptionIdx)}: ${escapeHtml(
                options[studentOptionIdx] ?? "Unavailable"
              )}`;
        const correctRespText = `Option ${String.fromCharCode(65 + correctOptionIdx)}: ${escapeHtml(
          options[correctOptionIdx] ?? "Unavailable"
        )}`;

        return `
          <section class="q-card">
            <div class="q-head">
              <div class="q-title-wrap">
                <span class="q-num">${questionNum}</span>
                <span class="q-label">Question ${questionNum}</span>
              </div>
              <div class="q-meta">
                <span class="marks">${questionMarks} ${questionMarks === 1 ? "Mark" : "Marks"}</span>
                <span class="badge ${statusClass}">${statusLabel}</span>
              </div>
            </div>
            <p class="q-text">${escapeHtml(q.text)}</p>
            ${safeImg ? `<div class="q-img-wrap"><img src="${escapeHtml(safeImg)}" alt="Question ${questionNum}" class="q-img" /></div>` : ""}
            <div class="opt-list">${optionsHtml}</div>
            <div class="q-summary">
              <div><strong>Your Response:</strong> ${yourRespText}</div>
              <div><strong>Correct Answer:</strong> ${correctRespText}</div>
            </div>
          </section>
        `;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(pdfTitle)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #18181b;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.45;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding-bottom: 12px;
      border-bottom: 2px solid #e4e4e7;
      margin-bottom: 14px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand img { height: 30px; width: auto; }
    .brand-sub { font-size: 9px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #71717a; }
    .doc-meta { text-align: right; font-size: 10px; color: #52525b; }
    .hero {
      border: 1px solid #e4e4e7;
      border-radius: 14px;
      padding: 14px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      margin-bottom: 12px;
      background: #fafafa;
    }
    .exam-title { font-size: 18px; font-weight: 800; margin: 0 0 4px 0; color: #09090b; }
    .exam-desc { font-size: 11px; color: #52525b; margin: 0 0 8px 0; }
    .exam-info { font-size: 10px; color: #52525b; display: flex; flex-wrap: wrap; gap: 12px; }
    .score-box {
      background: #18181b;
      color: #ffffff;
      border-radius: 12px;
      padding: 10px 16px;
      text-align: center;
      min-width: 128px;
      flex-shrink: 0;
    }
    .score-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; color: #a1a1aa; font-weight: 700; }
    .score-val { font-size: 20px; font-weight: 800; margin: 2px 0; }
    .score-val span { font-size: 11px; color: #a1a1aa; font-weight: 600; }
    .score-status { font-size: 10px; font-weight: 800; letter-spacing: 0.06em; }
    .status-pass { color: #34d399; }
    .status-fail { color: #fb7185; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 16px;
    }
    .sum-card {
      border: 1px solid #e4e4e7;
      border-radius: 10px;
      padding: 8px 10px;
      background: #ffffff;
    }
    .sum-label { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #71717a; }
    .sum-val { font-size: 16px; font-weight: 800; margin-top: 2px; }
    .sum-green { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
    .sum-red { background: #fff1f2; border-color: #fecdd3; color: #9f1239; }
    .sum-amber { background: #fffbeb; border-color: #fde68a; color: #92400e; }
    .q-card {
      border: 1px solid #e4e4e7;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .q-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }
    .q-title-wrap { display: flex; align-items: center; gap: 7px; }
    .q-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 6px;
      background: #18181b;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
    }
    .q-label { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #52525b; }
    .q-meta { display: flex; align-items: center; gap: 6px; }
    .marks { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 6px; background: #f4f4f5; color: #52525b; }
    .badge { font-size: 9px; font-weight: 800; padding: 2px 8px; border-radius: 999px; letter-spacing: 0.05em; }
    .badge-correct { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .badge-incorrect { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
    .badge-unanswered { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .q-text { font-size: 12.5px; font-weight: 700; margin: 0 0 8px 0; color: #09090b; white-space: pre-wrap; word-break: break-word; }
    .q-img-wrap { margin-bottom: 8px; }
    .q-img { max-width: 100%; max-height: 180px; border-radius: 8px; border: 1px solid #e4e4e7; object-fit: contain; }
    .opt-list { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; }
    .opt {
      border: 1px solid #e4e4e7;
      background: #fafafa;
      border-radius: 8px;
      padding: 6px 9px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 11px;
    }
    .opt-correct { border-color: #10b981; background: #ecfdf5; }
    .opt-incorrect { border-color: #f43f5e; background: #fff1f2; }
    .opt-left { display: flex; align-items: flex-start; gap: 7px; min-width: 0; }
    .opt-letter {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border-radius: 5px;
      background: #e4e4e7;
      color: #3f3f46;
      font-weight: 800;
      font-size: 10px;
      flex-shrink: 0;
    }
    .opt-correct .opt-letter { background: #059669; color: #ffffff; }
    .opt-incorrect .opt-letter { background: #e11d48; color: #ffffff; }
    .opt-text { word-break: break-word; }
    .opt-tag { font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; white-space: nowrap; flex-shrink: 0; }
    .tag-correct { background: #059669; color: #ffffff; }
    .tag-incorrect { background: #e11d48; color: #ffffff; }
    .q-summary {
      background: #f4f4f5;
      border-radius: 8px;
      padding: 6px 9px;
      font-size: 10px;
      color: #3f3f46;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 6px 14px;
    }
    .footer {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px solid #e4e4e7;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #71717a;
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <div class="brand">
      <img src="${escapeHtml(logoUrl)}" alt="Spruce Academia" />
      <span class="brand-sub">Examination Platform · Question Review</span>
    </div>
    <div class="doc-meta">
      <div><strong>${escapeHtml(user.name)}</strong></div>
      <div>${escapeHtml(user.email)}</div>
    </div>
  </header>

  <section class="hero">
    <div>
      <h1 class="exam-title">${escapeHtml(exam?.title || "Exam Result")}</h1>
      ${exam?.description ? `<p class="exam-desc">${escapeHtml(exam.description)}</p>` : ""}
      <div class="exam-info">
        <span><strong>Submitted (IST):</strong> ${escapeHtml(formatIST(result.submittedAt))}</span>
        <span><strong>Passing Score:</strong> ${escapeHtml(exam?.passingScore ?? "N/A")}</span>
        <span><strong>Total Questions:</strong> ${totalQuestions}</span>
      </div>
    </div>
    <div class="score-box">
      <div class="score-label">Final Score</div>
      <div class="score-val">${score} <span>/ ${totalMarks}</span></div>
      <div class="score-status ${result.isPassed ? "status-pass" : "status-fail"}">
        ${result.isPassed ? "PASSED" : "FAILED"} · ${percentage}%
      </div>
    </div>
  </section>

  <section class="summary-grid">
    <div class="sum-card"><div class="sum-label">Total Questions</div><div class="sum-val">${totalQuestions}</div></div>
    <div class="sum-card sum-green"><div class="sum-label">Correct</div><div class="sum-val">${correctCount}</div></div>
    <div class="sum-card sum-red"><div class="sum-label">Incorrect</div><div class="sum-val">${incorrectCount}</div></div>
    <div class="sum-card sum-amber"><div class="sum-label">Unanswered</div><div class="sum-val">${unansweredCount}</div></div>
  </section>

  ${questionsHtml}

  <footer class="footer">
    <span>Spruce Academia · Exam Questions &amp; Answer Review</span>
    <span>Generated on ${escapeHtml(generatedAt)} IST</span>
  </footer>
</body>
</html>`;

    const existing = document.getElementById("exam-pdf-print-frame");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "exam-pdf-print-frame";
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.opacity = "0";

    const originalTitle = document.title;
    let printed = false;

    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        document.title = pdfTitle;
        const win = iframe.contentWindow;
        if (!win) {
          throw new Error("Print frame unavailable");
        }
        win.focus();
        win.print();
      } catch {
        setPdfNotice("Unable to open PDF print dialog in this browser. Please try using Ctrl+P.");
      } finally {
        setDownloadingPdf(false);
        setTimeout(() => {
          document.title = originalTitle;
          iframe.remove();
        }, 1500);
      }
    };

    iframe.onload = () => {
      const imgs = Array.from(iframe.contentDocument?.images || []);
      if (imgs.length === 0) {
        triggerPrint();
        return;
      }
      let settled = 0;
      const done = () => {
        settled += 1;
        if (settled >= imgs.length) triggerPrint();
      };
      imgs.forEach((img) => {
        if (img.complete) done();
        else {
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        }
      });
      setTimeout(triggerPrint, 2500);
    };

    iframe.srcdoc = html;
    document.body.appendChild(iframe);
  };

  return (
    <div className="h-screen overflow-hidden bg-zinc-50/70 font-sans flex flex-col">
      <Navbar user={user} />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar role={user.role} />

        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-5xl mx-auto w-full pb-24">
          {/* Breadcrumb & PDF Download Action */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/dashboard/my-results"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500 hover:text-blue-600 transition-colors"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>Back to My Results</span>
            </Link>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-[11px] font-bold text-zinc-400 uppercase tracking-widest">
                Performance Review
              </span>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf || totalQuestions === 0}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold hover:bg-blue-600 transition-all shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {downloadingPdf ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Preparing PDF...</span>
                  </>
                ) : (
                  <>
                    <DownloadIcon className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {pdfNotice && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertIcon className="w-4 h-4 shrink-0" />
                <span>{pdfNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setPdfNotice(null)}
                aria-label="Dismiss notice"
                className="text-amber-600 hover:text-amber-900 p-1"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Exam Result Hero Header Card */}
          <div className="bg-white rounded-[28px] md:rounded-[32px] p-5 sm:p-6 md:p-8 shadow-sm border border-zinc-200/80 mb-8 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500" />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="min-w-0">
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <h1 className="text-2xl md:text-3xl font-black text-zinc-900 tracking-tight break-words">
                    {exam?.title || "Exam Result"}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                      result.isPassed
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}
                  >
                    {result.isPassed ? (
                      <CheckIcon className="w-3.5 h-3.5" />
                    ) : (
                      <XIcon className="w-3.5 h-3.5" />
                    )}
                    {result.isPassed ? "Passed" : "Failed"}
                  </span>
                </div>
                {exam?.description && (
                  <p className="text-zinc-500 text-xs md:text-sm font-medium mb-3 max-w-2xl leading-relaxed break-words">
                    {exam.description}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-bold text-zinc-500">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <CalendarIcon className="w-3.5 h-3.5 text-zinc-400" />
                    Submitted (IST): {formatIST(result.submittedAt)}
                  </span>
                  <span className="hidden sm:inline text-zinc-300">|</span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <AwardIcon className="w-3.5 h-3.5 text-zinc-400" />
                    Passing Score: {exam?.passingScore ?? "N/A"}
                  </span>
                </div>
              </div>

              {/* Large Score Badge */}
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-800 text-white rounded-3xl p-5 sm:p-6 md:p-7 sm:min-w-[200px] text-center shadow-xl shadow-zinc-900/10 flex-shrink-0">
                <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 block mb-1">
                  Final Score
                </span>
                <div className="text-3xl md:text-4xl font-black tracking-tight text-white mb-2 tabular-nums">
                  {score}{" "}
                  <span className="text-sm md:text-base font-bold text-zinc-400 font-sans">
                    / {totalMarks}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full text-xs font-black text-zinc-200 tabular-nums">
                  <AwardIcon className="w-3.5 h-3.5" />
                  <span>{percentage}% Achieved</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics Statistics Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-8">
            <div className="bg-white rounded-2xl p-4 md:p-5 border border-zinc-200/80 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block mb-1">
                Total Questions
              </span>
              <p className="text-2xl font-black text-zinc-900 tabular-nums">{totalQuestions}</p>
            </div>
            <div className="bg-emerald-50/60 rounded-2xl p-4 md:p-5 border border-emerald-200/80 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block mb-1">
                Correct
              </span>
              <p className="text-2xl font-black text-emerald-800 tabular-nums">{correctCount}</p>
            </div>
            <div className="bg-rose-50/60 rounded-2xl p-4 md:p-5 border border-rose-200/80 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 block mb-1">
                Incorrect
              </span>
              <p className="text-2xl font-black text-rose-800 tabular-nums">{incorrectCount}</p>
            </div>
            <div className="bg-amber-50/60 rounded-2xl p-4 md:p-5 border border-amber-200/80 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 block mb-1">
                Unanswered
              </span>
              <p className="text-2xl font-black text-amber-800 tabular-nums">{unansweredCount}</p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all tabular-nums ${
                filter === "all"
                  ? "bg-zinc-900 text-white shadow-md"
                  : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100"
              }`}
            >
              All Questions ({totalQuestions})
            </button>
            <button
              type="button"
              onClick={() => setFilter("correct")}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all tabular-nums ${
                filter === "correct"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                  : "bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
              }`}
            >
              <CheckIcon className="w-3.5 h-3.5" />
              Correct ({correctCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("incorrect")}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all tabular-nums ${
                filter === "incorrect"
                  ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                  : "bg-white text-rose-700 border border-rose-200 hover:bg-rose-50"
              }`}
            >
              <XIcon className="w-3.5 h-3.5" />
              Incorrect ({incorrectCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unanswered")}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all tabular-nums ${
                filter === "unanswered"
                  ? "bg-amber-600 text-white shadow-md shadow-amber-500/20"
                  : "bg-white text-amber-700 border border-amber-200 hover:bg-amber-50"
              }`}
            >
              <MinusIcon className="w-3.5 h-3.5" />
              Unanswered ({unansweredCount})
            </button>
          </div>

          {/* Questions Review List */}
          <div className="space-y-6">
            {filteredQuestions.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-zinc-200/80 shadow-sm">
                <p className="text-zinc-500 font-bold text-sm">No questions in this filter category.</p>
              </div>
            ) : (
              filteredQuestions.map((q, displayIdx) => {
                const isSkipped =
                  q.studentSelectedOptionIndex === null || q.studentSelectedOptionIndex === undefined;
                const studentOptionIdx = !isSkipped ? Number(q.studentSelectedOptionIndex) : null;
                const correctOptionIdx = Number(q.correctOptionIndex);
                const questionNum = q.displayIndex || displayIdx + 1;
                const questionKey = `${q.questionIndex}-${questionNum}-${displayIdx}`;
                const options = Array.isArray(q.options) ? q.options : [];
                const questionMarks = q.marks ?? 1;

                return (
                  <div
                    key={questionKey}
                    className="bg-white rounded-3xl p-5 sm:p-6 md:p-8 shadow-sm border border-zinc-200/80 transition-all"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-xl bg-zinc-900 text-white font-black text-xs flex items-center justify-center shadow-sm shrink-0 tabular-nums">
                          {questionNum}
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-zinc-500">
                          Question {questionNum}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-zinc-100 text-zinc-600 tabular-nums">
                          {questionMarks} {questionMarks === 1 ? "Mark" : "Marks"}
                        </span>

                        {q.isCorrect ? (
                          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1.5">
                            <CheckIcon className="w-3.5 h-3.5" />
                            Correct
                          </span>
                        ) : isSkipped ? (
                          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1.5">
                            <MinusIcon className="w-3.5 h-3.5" />
                            Unanswered
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1.5">
                            <XIcon className="w-3.5 h-3.5" />
                            Incorrect
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Question Text */}
                    <h3 className="text-base md:text-lg font-bold text-zinc-900 leading-relaxed mb-4 break-words">
                      {q.text}
                    </h3>

                    {/* Optional Question Image */}
                    {q.image &&
                      (failedImages[questionKey] ? (
                        <div className="w-full max-w-md px-4 py-6 rounded-2xl border border-zinc-200 bg-zinc-50 flex flex-col items-center justify-center gap-1.5 text-xs font-medium text-zinc-500 mb-6">
                          <PhotoIcon className="w-5 h-5 text-zinc-400" />
                          <span>Image unavailable</span>
                        </div>
                      ) : (
                        <div className="relative w-full max-w-md h-52 rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-100 mb-6">
                          <img
                            src={q.image}
                            alt={`Question ${questionNum}`}
                            className="w-full h-full object-contain"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [questionKey]: true }))
                            }
                          />
                        </div>
                      ))}

                    {/* Options List */}
                    <div className="space-y-3 mt-4">
                      {options.map((option, optIdx) => {
                        const isStudentChoice = studentOptionIdx === optIdx;
                        const isCorrectOption = correctOptionIdx === optIdx;

                        let styleClasses = "border-zinc-200 bg-zinc-50/50 text-zinc-700";
                        let circleClasses = "bg-zinc-200 text-zinc-700";
                        let badgeContent = null;

                        if (isStudentChoice && isCorrectOption) {
                          styleClasses =
                            "border-emerald-500 bg-emerald-50/80 text-emerald-950 ring-2 ring-emerald-500/20";
                          circleClasses = "bg-emerald-600 text-white";
                          badgeContent = (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2.5 py-1 rounded-md text-[11px] font-black bg-emerald-700 text-white shadow-sm inline-flex items-center gap-1">
                                <CheckIcon className="w-3 h-3" />
                                <span>Your Response</span>
                              </span>
                              <span className="px-2.5 py-1 rounded-md text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1">
                                <CheckIcon className="w-3 h-3" />
                                <span>Correct Answer</span>
                              </span>
                            </div>
                          );
                        } else if (isStudentChoice && !isCorrectOption) {
                          styleClasses =
                            "border-rose-500 bg-rose-50/80 text-rose-950 ring-2 ring-rose-500/20";
                          circleClasses = "bg-rose-600 text-white";
                          badgeContent = (
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-black bg-rose-600 text-white shadow-sm inline-flex items-center gap-1">
                              <XIcon className="w-3 h-3" />
                              <span>Your Response (Incorrect)</span>
                            </span>
                          );
                        } else if (isCorrectOption) {
                          styleClasses =
                            "border-emerald-500 bg-emerald-50/60 text-emerald-950 ring-1 ring-emerald-500/20";
                          circleClasses = "bg-emerald-600 text-white";
                          badgeContent = (
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-black bg-emerald-600 text-white shadow-sm inline-flex items-center gap-1">
                              <CheckIcon className="w-3 h-3" />
                              <span>Correct Answer</span>
                            </span>
                          );
                        }

                        return (
                          <div
                            key={optIdx}
                            className={`p-3.5 sm:p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${styleClasses}`}
                          >
                            <div className="flex items-start sm:items-center gap-3 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black flex-shrink-0 ${circleClasses}`}
                              >
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              <span className="font-semibold text-sm leading-snug break-words">
                                {option}
                              </span>
                            </div>

                            {badgeContent && (
                              <div className="self-start sm:self-auto flex-shrink-0">
                                {badgeContent}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Comparison Summary Banner */}
                    <div className="mt-5 p-4 rounded-2xl bg-zinc-50/90 border border-zinc-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="font-black text-zinc-400 uppercase tracking-wider text-[10px]">
                          Your Response:
                        </span>
                        {isSkipped || studentOptionIdx === null ? (
                          <span className="font-bold px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-200 inline-flex items-center gap-1">
                            <MinusIcon className="w-3 h-3" />
                            Not Attempted
                          </span>
                        ) : (
                          <span
                            className={`font-black px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 break-words ${
                              q.isCorrect
                                ? "bg-emerald-100 text-emerald-950 border-emerald-300"
                                : "bg-rose-100 text-rose-950 border-rose-300"
                            }`}
                          >
                            {q.isCorrect ? (
                              <CheckIcon className="w-3 h-3 shrink-0" />
                            ) : (
                              <XIcon className="w-3 h-3 shrink-0" />
                            )}
                            <span>
                              Option {String.fromCharCode(65 + studentOptionIdx)}:{" "}
                              <span className="font-semibold">
                                {options[studentOptionIdx] ?? "Unavailable"}
                              </span>
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="font-black text-zinc-400 uppercase tracking-wider text-[10px]">
                          Correct Answer:
                        </span>
                        <span className="font-black px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-950 border border-emerald-300 inline-flex items-center gap-1.5 break-words">
                          <CheckIcon className="w-3 h-3 shrink-0" />
                          <span>
                            Option {String.fromCharCode(65 + correctOptionIdx)}:{" "}
                            <span className="font-semibold">
                              {options[correctOptionIdx] ?? "Unavailable"}
                            </span>
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
