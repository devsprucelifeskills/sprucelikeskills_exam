"use client";

import { useState, useEffect, useCallback, use } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import * as XLSX from "xlsx";

interface AdminUser {
  name: string;
  email: string;
  role: string;
}

interface ExamQuestion {
  text: string;
  options: string[];
  correctOptionIndex: number;
  marks?: number;
  image?: string;
}

interface ExamInfo {
  _id: string;
  title?: string;
  description?: string;
  duration?: number;
  passingScore?: number;
  totalMarks?: number;
  startTime?: string;
  endTime?: string;
  questions?: ExamQuestion[];
}

interface StudentAnswer {
  questionIndex: number;
  selectedOptionIndex: number | null;
}

interface ResultRow {
  _id: string;
  studentId?: string;
  studentName?: string;
  studentEmail?: string;
  score: number;
  isPassed: boolean;
  startedAt?: string | null;
  createdAt: string;
  answers?: StudentAnswer[];
}

interface ExamStats {
  totalSubmissions: number;
  passed: number;
  avgScore: number;
}

type ReviewFilter = "all" | "correct" | "incorrect" | "unanswered";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const toIST = (date?: string | Date | null) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "N/A";
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(ist.getUTCDate())}/${pad(ist.getUTCMonth() + 1)}/${ist.getUTCFullYear()}, ${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())}`;
};

const sanitizeFilename = (name?: string) => {
  const cleaned = (name || "Exam")
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, "_");
  return cleaned || "Exam";
};

const computeStats = (rows: ResultRow[]): ExamStats => {
  const totalSubmissions = rows.length;
  const passed = rows.filter((r) => r.isPassed).length;
  const avgScore =
    totalSubmissions > 0
      ? Math.round((rows.reduce((sum, r) => sum + (Number(r.score) || 0), 0) / totalSubmissions) * 100) / 100
      : 0;
  return { totalSubmissions, passed, avgScore };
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

function ClockIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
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

function DocumentTextIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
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

function ChartBarIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}

function InboxIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
    </svg>
  );
}

function RefreshIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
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

export default function ExamResultsPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = use(params);
  const router = useRouter();

  const [user, setUser] = useState<AdminUser | null>(null);
  const [exam, setExam] = useState<ExamInfo | null>(null);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [reconducting, setReconducting] = useState<string | null>(null);
  const [reconductTarget, setReconductTarget] = useState<ResultRow | null>(null);

  const [selectedResult, setSelectedResult] = useState<ResultRow | null>(null);
  const [modalFilter, setModalFilter] = useState<ReviewFilter>("all");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [downloadingJson, setDownloadingJson] = useState(false);

  const isInvalidDateRange = Boolean(
    filterStartDate && filterEndDate && filterStartDate > filterEndDate
  );

  const getFilteredResults = () => {
    if (isInvalidDateRange) return [];
    if (!filterStartDate && !filterEndDate) return results;

    const startMs = filterStartDate
      ? new Date(`${filterStartDate}T00:00:00.000+05:30`).getTime()
      : null;
    const endMs = filterEndDate
      ? new Date(`${filterEndDate}T23:59:59.999+05:30`).getTime()
      : null;

    return results.filter((r) => {
      const time = new Date(r.createdAt).getTime();
      if (Number.isNaN(time)) return false;
      if (startMs !== null && !Number.isNaN(startMs) && time < startMs) return false;
      if (endMs !== null && !Number.isNaN(endMs) && time > endMs) return false;
      return true;
    });
  };

  const filteredResults = getFilteredResults();
  const isFiltered = Boolean(filterStartDate || filterEndDate);
  const displayStats = computeStats(filteredResults);
  const passRate =
    displayStats.totalSubmissions > 0
      ? Math.round((displayStats.passed / displayStats.totalSubmissions) * 100)
      : 0;

  const getReviewQuestions = () => {
    if (!selectedResult || !exam?.questions) return [];

    const selectedAnswers = new Map<string, number | null>(
      (selectedResult.answers || []).map((answer) => {
        const rawSelection = answer.selectedOptionIndex;
        const selectedOptionIndex =
          rawSelection === null || rawSelection === undefined ? null : Number(rawSelection);
        return [String(answer.questionIndex), selectedOptionIndex];
      })
    );
    const assignedIndices = (selectedResult.answers || []).map((answer) => answer.questionIndex);
    const indices =
      assignedIndices.length > 0
        ? assignedIndices
        : exam.questions.map((_, index) => index);

    return indices
      .map((questionIndex, orderIndex) => {
        const question = exam.questions?.[questionIndex];
        if (!question) return null;
        const selectedOptionIndex = selectedAnswers.has(String(questionIndex))
          ? (selectedAnswers.get(String(questionIndex)) ?? null)
          : null;
        const correctOptionIndex = Number(question.correctOptionIndex);
        return {
          key: `${questionIndex}-${orderIndex}`,
          displayIndex: orderIndex + 1,
          question,
          correctOptionIndex,
          selectedOptionIndex,
          isAnswered: selectedOptionIndex !== null,
          isCorrect: selectedOptionIndex !== null && selectedOptionIndex === correctOptionIndex,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const reviewQuestions = getReviewQuestions();
  const reviewCorrectCount = reviewQuestions.filter((item) => item.isCorrect).length;
  const reviewUnansweredCount = reviewQuestions.filter((item) => !item.isAnswered).length;
  const reviewIncorrectCount = reviewQuestions.length - reviewCorrectCount - reviewUnansweredCount;

  const filteredReviewQuestions = reviewQuestions.filter((item) => {
    if (modalFilter === "correct") return item.isCorrect;
    if (modalFilter === "incorrect") return !item.isCorrect && item.isAnswered;
    if (modalFilter === "unanswered") return !item.isAnswered;
    return true;
  });

  // Lock body scroll and close modals on Escape key
  useEffect(() => {
    const isModalOpen = Boolean(selectedResult || reconductTarget);
    if (!isModalOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (reconductTarget && !reconducting) {
          setReconductTarget(null);
        } else if (selectedResult) {
          setSelectedResult(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedResult, reconductTarget, reconducting]);

  const openAttemptReview = (result: ResultRow) => {
    setModalFilter("all");
    setFailedImages({});
    setSelectedResult(result);
  };

  const exportToExcel = () => {
    setActionError(null);
    if (!exam) return;
    if (isInvalidDateRange) {
      setActionError("Start date cannot be after end date.");
      return;
    }
    if (!filteredResults.length) {
      setActionError("No results available to export.");
      return;
    }

    const sortedScores = [...filteredResults]
      .map((r) => Number(r.score) || 0)
      .sort((a, b) => b - a);
    const totalMarks = Number(exam.totalMarks) || 0;

    const data = filteredResults.map((r, index) => {
      const numericScore = Number(r.score) || 0;
      const rank = sortedScores.indexOf(numericScore) + 1;
      const pct = totalMarks > 0 ? `${((numericScore / totalMarks) * 100).toFixed(2)}%` : "N/A";
      return {
        "S.No.": index + 1,
        "Rank": rank,
        "Student Name": r.studentName || "N/A",
        "Email": r.studentEmail || "N/A",
        "Score": numericScore,
        "Total Marks": totalMarks,
        "Percentage": pct,
        "Status": r.isPassed ? "PASSED" : "FAILED",
        "Started At (IST)": r.startedAt ? toIST(r.startedAt) : "N/A",
        "Submitted At (IST)": toIST(r.createdAt),
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Results");

    worksheet["!cols"] = [
      { wch: 7 },
      { wch: 7 },
      { wch: 25 },
      { wch: 30 },
      { wch: 8 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 23 },
      { wch: 23 },
    ];

    const suffix =
      filterStartDate || filterEndDate
        ? `_Filtered_${filterStartDate || "start"}_to_${filterEndDate || "end"}`
        : "";
    XLSX.writeFile(workbook, `${sanitizeFilename(exam.title)}_Results${suffix}.xlsx`);
  };

  const downloadJson = () => {
    setActionError(null);
    if (!exam) return;
    if (isInvalidDateRange) {
      setActionError("Start date cannot be after end date.");
      return;
    }
    if (!filteredResults.length) {
      setActionError("No results available to export.");
      return;
    }

    setDownloadingJson(true);
    try {
      const data = {
        exam: {
          _id: exam._id,
          title: exam.title || "Untitled Exam",
          description: exam.description || "",
          duration: exam.duration ?? 0,
          startTime: exam.startTime ? toIST(exam.startTime) : null,
          endTime: exam.endTime ? toIST(exam.endTime) : null,
          passingScore: exam.passingScore ?? 0,
          totalMarks: exam.totalMarks ?? 0,
        },
        filter: {
          timezone: "IST (UTC+05:30)",
          startDate: filterStartDate || null,
          endDate: filterEndDate || null,
        },
        totalResults: filteredResults.length,
        results: filteredResults.map((r) => ({
          _id: r._id,
          studentName: r.studentName || "N/A",
          studentEmail: r.studentEmail || "N/A",
          score: r.score,
          isPassed: r.isPassed,
          startedAt: r.startedAt ? toIST(r.startedAt) : null,
          submittedAt: r.createdAt ? toIST(r.createdAt) : null,
          answers: r.answers || [],
        })),
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      const suffix =
        filterStartDate || filterEndDate
          ? `_Filtered_${filterStartDate || "start"}_to_${filterEndDate || "end"}`
          : "";
      link.download = `${sanitizeFilename(exam.title)}_Results${suffix}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch {
      setActionError("Failed to generate JSON export. Please try again.");
    } finally {
      setDownloadingJson(false);
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setActionSuccess(null);
    setSelectedResult(null);
    setReconductTarget(null);
    try {
      const userRes = await axios.get<{ success: boolean; user: AdminUser }>(
        `${API_URL}/api/auth/me`,
        { withCredentials: true }
      );
      if (!userRes.data.success || !["admin", "trainer"].includes(userRes.data.user.role)) {
        router.push("/dashboard");
        return;
      }
      setUser(userRes.data.user);

      try {
        const res = await axios.get<{
          success: boolean;
          exam?: ExamInfo;
          results?: ResultRow[];
          message?: string;
        }>(`${API_URL}/api/exam/admin/exam-results/${examId}`, { withCredentials: true });
        if (res.data.success && res.data.exam) {
          setExam(res.data.exam);
          setResults(res.data.results || []);
        } else {
          setLoadError(res.data.message || "Failed to load exam results.");
        }
      } catch (err) {
        if (axios.isAxiosError<{ message?: string }>(err)) {
          if (err.response?.status === 401) {
            router.push("/");
            return;
          }
          setLoadError(err.response?.data?.message || "Failed to load exam results.");
        } else {
          setLoadError("Failed to load exam results.");
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
        router.push("/dashboard");
        return;
      }
      setLoadError("Unable to verify your session. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [examId, router]);

  useEffect(() => {
    setFilterStartDate("");
    setFilterEndDate("");
    setModalFilter("all");
    fetchData();
  }, [fetchData]);

  const confirmReconduct = async () => {
    if (!reconductTarget) return;
    if (!reconductTarget.studentId) {
      setActionError("Cannot reconduct: student ID is missing for this record.");
      setReconductTarget(null);
      return;
    }

    setReconducting(reconductTarget._id);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await axios.post<{ success: boolean; message?: string }>(
        `${API_URL}/api/exam/admin/reconduct/${examId}/${reconductTarget.studentId}`,
        {},
        { withCredentials: true }
      );
      if (res.data.success) {
        const studentName = reconductTarget.studentName || "Student";
        setResults((prev) => prev.filter((r) => r._id !== reconductTarget._id));
        if (selectedResult?._id === reconductTarget._id) {
          setSelectedResult(null);
        }
        setActionSuccess(`${studentName}'s previous attempt was cleared. They can now retake this exam.`);
      } else {
        setActionError(res.data.message || "Failed to reconduct exam.");
      }
    } catch (err) {
      if (axios.isAxiosError<{ message?: string }>(err)) {
        setActionError(err.response?.data?.message || "Failed to reconduct exam.");
      } else {
        setActionError("Failed to reconduct exam.");
      }
    } finally {
      setReconducting(null);
      setReconductTarget(null);
    }
  };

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
          <h2 className="text-xl font-bold text-zinc-900 mb-2">Unable to Load Results</h2>
          <p className="text-sm text-zinc-500 mb-6">{loadError || "Please sign in as an admin or trainer."}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={fetchData}
              className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
            >
              Retry
            </button>
            <Link
              href="/dashboard/results"
              className="px-5 py-2.5 bg-zinc-100 text-zinc-700 rounded-xl font-bold text-sm hover:bg-zinc-200 transition-all"
            >
              Back to Results
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="h-screen overflow-hidden bg-white font-sans flex flex-col">
        <Navbar user={user} />
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <Sidebar role={user.role} />
          <main className="min-w-0 flex-1 flex flex-col items-center justify-center p-6">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600 mb-3"></div>
            <p className="text-sm font-medium text-zinc-500">Loading exam results...</p>
          </main>
        </div>
      </div>
    );
  }

  if (loadError || !exam) {
    return (
      <div className="h-screen overflow-hidden bg-white font-sans flex flex-col">
        <Navbar user={user} />
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <Sidebar role={user.role} />
          <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-4xl mx-auto w-full">
            <Link
              href="/dashboard/results"
              className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 mb-6 transition-colors font-medium"
            >
              <ArrowLeftIcon className="w-4 h-4" />
              <span>Back to Results</span>
            </Link>

            <div className="bg-white rounded-3xl p-8 md:p-12 text-center border border-red-200 shadow-sm">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-100">
                <AlertIcon className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-black text-zinc-900 mb-2">Unable to Load Exam Results</h2>
              <p className="text-sm text-zinc-600 max-w-md mx-auto mb-6 break-words">
                {loadError || "The requested exam could not be found."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={fetchData}
                  className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
                >
                  Retry
                </button>
                <Link
                  href="/dashboard/results"
                  className="px-6 py-2.5 bg-zinc-900 text-white rounded-xl font-bold text-sm hover:bg-zinc-800 transition-all"
                >
                  Back to Results
                </Link>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const totalMarks = Number(exam.totalMarks) || 0;
  const selectedScore = selectedResult ? Number(selectedResult.score) || 0 : 0;
  const selectedPct = totalMarks > 0 ? Math.round((selectedScore / totalMarks) * 100) : 0;
  const exportDisabled = filteredResults.length === 0 || isInvalidDateRange;

  return (
    <div className="h-screen overflow-hidden bg-white font-sans flex flex-col">
      <Navbar user={user} />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar role={user.role} />

        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-7xl mx-auto w-full">
          {/* Back link */}
          <Link
            href="/dashboard/results"
            className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 mb-6 transition-colors font-medium"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Back to Results</span>
          </Link>

          {/* Exam header */}
          <header className="mb-6 md:mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-extrabold text-zinc-900 tracking-tight break-words">
                {exam.title || "Untitled Exam"}
              </h1>
              {exam.description && (
                <p className="text-zinc-500 mt-1 text-sm md:text-base break-words">{exam.description}</p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xs sm:text-sm text-zinc-500 font-medium tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="w-4 h-4 text-zinc-400" />
                  {exam.duration ?? 0} min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <AwardIcon className="w-4 h-4 text-zinc-400" />
                  Passing Score: {exam.passingScore ?? 0} / {totalMarks}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <DocumentTextIcon className="w-4 h-4 text-zinc-400" />
                  {exam.questions?.length ?? 0} questions
                </span>
                {exam.startTime && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarIcon className="w-4 h-4 text-zinc-400" />
                    Started (IST): {toIST(exam.startTime)}
                  </span>
                )}
              </div>
            </div>

            {results.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={exportToExcel}
                  disabled={exportDisabled}
                  className="flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 bg-emerald-600 text-white rounded-2xl text-sm font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={downloadJson}
                  disabled={downloadingJson || exportDisabled}
                  className="flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 bg-blue-600 text-white rounded-2xl text-sm font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  {downloadingJson ? (
                    <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                  )}
                  Download JSON
                </button>
              </div>
            )}
          </header>

          {/* Inline Action Feedback Banners */}
          {actionError && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertIcon className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error"
                className="text-red-500 hover:text-red-800 p-1"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {actionSuccess && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4 shrink-0" />
                <span>{actionSuccess}</span>
              </span>
              <button
                type="button"
                onClick={() => setActionSuccess(null)}
                aria-label="Dismiss message"
                className="text-emerald-600 hover:text-emerald-900 p-1"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Date range filter */}
          {results.length > 0 && (
            <div className="bg-zinc-50 rounded-2xl p-4 mb-6 md:mb-8 border border-zinc-200/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-4">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="filter-start-date"
                    className="text-xs font-bold text-zinc-500 uppercase tracking-wider"
                  >
                    Start Date (IST)
                  </label>
                  <input
                    id="filter-start-date"
                    type="date"
                    value={filterStartDate}
                    max={filterEndDate || undefined}
                    onChange={(e) => setFilterStartDate(e.target.value)}
                    className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="filter-end-date"
                    className="text-xs font-bold text-zinc-500 uppercase tracking-wider"
                  >
                    End Date (IST)
                  </label>
                  <input
                    id="filter-end-date"
                    type="date"
                    value={filterEndDate}
                    min={filterStartDate || undefined}
                    onChange={(e) => setFilterEndDate(e.target.value)}
                    className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                {isFiltered && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterStartDate("");
                      setFilterEndDate("");
                    }}
                    className="self-start sm:self-auto px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-600 text-sm font-bold hover:bg-zinc-100 transition-colors"
                  >
                    Clear Filters
                  </button>
                )}
                <div className="sm:ml-auto text-sm text-zinc-500 font-medium tabular-nums">
                  Showing <span className="font-bold text-zinc-900">{filteredResults.length}</span> of{" "}
                  {results.length} results
                </div>
              </div>

              {isInvalidDateRange && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
                  <AlertIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Start date cannot be after end date. Please adjust the date range.</span>
                </p>
              )}
            </div>
          )}

          {/* Stats cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 md:mb-8">
            <StatCard
              label={isFiltered ? "Filtered Submissions" : "Total Submissions"}
              value={displayStats.totalSubmissions}
              sub={isFiltered ? `out of ${results.length} total` : undefined}
              color="blue"
              icon={<ClipboardIcon className="w-5 h-5" />}
            />
            <StatCard
              label="Pass Rate"
              value={`${passRate}%`}
              sub={`${displayStats.passed} / ${displayStats.totalSubmissions} passed`}
              color="green"
              icon={<CheckCircleIcon className="w-5 h-5" />}
            />
            <StatCard
              label="Average Score"
              value={displayStats.avgScore}
              sub={`out of ${totalMarks}`}
              color="violet"
              icon={<ChartBarIcon className="w-5 h-5" />}
            />
          </div>

          {/* Results table / empty state */}
          {filteredResults.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 md:p-12 text-center border border-zinc-200/80 shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto mb-4">
                <InboxIcon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-zinc-900 mb-2">
                {results.length === 0
                  ? "No Submissions Yet"
                  : isInvalidDateRange
                  ? "Invalid Date Range"
                  : "No Results Match Filter"}
              </h3>
              <p className="text-zinc-500 text-sm md:text-base">
                {results.length === 0
                  ? "No students have submitted this exam."
                  : isInvalidDateRange
                  ? "Start date must be on or before the end date."
                  : "Try adjusting or clearing the date range filters."}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block bg-white rounded-3xl shadow-sm border border-zinc-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 text-zinc-500 text-xs uppercase tracking-wider">
                        <th className="p-4 font-semibold border-b border-zinc-200">#</th>
                        <th className="p-4 font-semibold border-b border-zinc-200">Student</th>
                        <th className="p-4 font-semibold border-b border-zinc-200">Started At (IST)</th>
                        <th className="p-4 font-semibold border-b border-zinc-200">Submitted At (IST)</th>
                        <th className="p-4 font-semibold border-b border-zinc-200 text-center">Score</th>
                        <th className="p-4 font-semibold border-b border-zinc-200 text-center">Status</th>
                        <th className="p-4 font-semibold border-b border-zinc-200 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredResults.map((result, idx) => (
                        <tr key={result._id} className="hover:bg-zinc-50/60 transition-colors">
                          <td className="p-4 text-zinc-400 text-sm tabular-nums">{idx + 1}</td>
                          <td className="p-4">
                            <p className="font-bold text-zinc-900 break-words">
                              {result.studentName || "Unknown Student"}
                            </p>
                            <p className="text-sm text-zinc-500 break-all">
                              {result.studentEmail || "N/A"}
                            </p>
                          </td>
                          <td className="p-4 text-zinc-600 text-sm whitespace-nowrap tabular-nums">
                            {result.startedAt ? (
                              toIST(result.startedAt)
                            ) : (
                              <span className="text-zinc-400 italic">N/A</span>
                            )}
                          </td>
                          <td className="p-4 text-zinc-600 text-sm whitespace-nowrap tabular-nums">
                            {toIST(result.createdAt)}
                          </td>
                          <td className="p-4 text-center whitespace-nowrap tabular-nums">
                            <span className="font-mono font-bold text-zinc-900 text-lg">
                              {result.score}
                            </span>
                            <span className="text-zinc-400 text-sm"> / {totalMarks}</span>
                          </td>
                          <td className="p-4 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                                result.isPassed
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
                            >
                              {result.isPassed ? (
                                <CheckIcon className="w-3 h-3" />
                              ) : (
                                <XIcon className="w-3 h-3" />
                              )}
                              {result.isPassed ? "PASSED" : "FAILED"}
                            </span>
                          </td>
                          <td className="p-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => openAttemptReview(result)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 transition-colors whitespace-nowrap"
                              >
                                Review Answers
                              </button>
                              <button
                                type="button"
                                onClick={() => setReconductTarget(result)}
                                disabled={reconducting === result._id}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold hover:bg-amber-100 transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                              >
                                {reconducting === result._id ? (
                                  <>
                                    <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                    Processing...
                                  </>
                                ) : (
                                  <>
                                    <RefreshIcon className="w-3.5 h-3.5" />
                                    <span>Reconduct</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Card Layout */}
              <div className="md:hidden space-y-4">
                {filteredResults.map((result, idx) => (
                  <div
                    key={result._id}
                    className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-zinc-400 tabular-nums">#{idx + 1}</p>
                        <h3 className="font-bold text-zinc-900 break-words">
                          {result.studentName || "Unknown Student"}
                        </h3>
                        <p className="text-xs text-zinc-500 break-all">
                          {result.studentEmail || "N/A"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          result.isPassed
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {result.isPassed ? (
                          <CheckIcon className="w-3 h-3" />
                        ) : (
                          <XIcon className="w-3 h-3" />
                        )}
                        {result.isPassed ? "PASSED" : "FAILED"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100 text-xs">
                      <div>
                        <p className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">Score</p>
                        <p className="font-mono font-bold text-zinc-900 text-base mt-0.5 tabular-nums">
                          {result.score}{" "}
                          <span className="font-sans text-xs text-zinc-400 font-normal">/ {totalMarks}</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">
                          Submitted (IST)
                        </p>
                        <p className="text-zinc-700 font-medium mt-0.5 tabular-nums">
                          {toIST(result.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openAttemptReview(result)}
                        className="px-3 py-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 transition-colors"
                      >
                        Review Answers
                      </button>
                      <button
                        type="button"
                        onClick={() => setReconductTarget(result)}
                        disabled={reconducting === result._id}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold hover:bg-amber-100 transition-colors disabled:opacity-60"
                      >
                        {reconducting === result._id ? (
                          "Processing..."
                        ) : (
                          <>
                            <RefreshIcon className="w-3.5 h-3.5" />
                            <span>Reconduct</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Attempt Review Modal */}
      {selectedResult && (
        <div
          className="fixed inset-0 z-[100] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attempt-review-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedResult(null);
          }}
        >
          <div className="w-full max-w-4xl max-h-[92vh] overflow-hidden bg-white rounded-3xl shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-zinc-200 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 id="attempt-review-title" className="text-lg sm:text-xl font-black text-zinc-900">
                      Attempt Review
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${
                        selectedResult.isPassed
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {selectedResult.isPassed ? (
                        <CheckIcon className="w-3 h-3" />
                      ) : (
                        <XIcon className="w-3 h-3" />
                      )}
                      {selectedResult.isPassed ? "Passed" : "Failed"}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-500 mt-1 break-words">
                    <span className="font-semibold text-zinc-700">
                      {selectedResult.studentName || "Unknown Student"}
                    </span>{" "}
                    · {selectedResult.studentEmail || "N/A"}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                    Submitted (IST): {toIST(selectedResult.createdAt)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedResult(null)}
                  className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-zinc-200 transition-colors flex items-center justify-center"
                  aria-label="Close attempt review"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Score & Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-zinc-900 text-white rounded-xl px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Score</p>
                  <p className="text-base sm:text-lg font-black tabular-nums">
                    {selectedScore}
                    <span className="text-xs font-semibold text-zinc-400"> / {totalMarks}</span>{" "}
                    <span className="text-xs font-bold text-zinc-300">({selectedPct}%)</span>
                  </p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Correct</p>
                  <p className="text-base sm:text-lg font-black text-emerald-800 tabular-nums">
                    {reviewCorrectCount}
                  </p>
                </div>
                <div className="bg-rose-50 border border-rose-200/80 rounded-xl px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Incorrect</p>
                  <p className="text-base sm:text-lg font-black text-rose-800 tabular-nums">
                    {reviewIncorrectCount}
                  </p>
                </div>
                <div className="bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Unanswered</p>
                  <p className="text-base sm:text-lg font-black text-amber-800 tabular-nums">
                    {reviewUnansweredCount}
                  </p>
                </div>
              </div>

              {/* Filter Pills */}
              {reviewQuestions.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setModalFilter("all")}
                    className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all tabular-nums ${
                      modalFilter === "all"
                        ? "bg-zinc-900 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                    }`}
                  >
                    All ({reviewQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalFilter("correct")}
                    className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all tabular-nums ${
                      modalFilter === "correct"
                        ? "bg-emerald-600 text-white"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    <CheckIcon className="w-3 h-3" />
                    Correct ({reviewCorrectCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalFilter("incorrect")}
                    className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all tabular-nums ${
                      modalFilter === "incorrect"
                        ? "bg-rose-600 text-white"
                        : "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                    }`}
                  >
                    <XIcon className="w-3 h-3" />
                    Incorrect ({reviewIncorrectCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalFilter("unanswered")}
                    className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all tabular-nums ${
                      modalFilter === "unanswered"
                        ? "bg-amber-600 text-white"
                        : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                    }`}
                  >
                    <MinusIcon className="w-3 h-3" />
                    Unanswered ({reviewUnansweredCount})
                  </button>
                </div>
              )}
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              {reviewQuestions.length === 0 ? (
                <p className="text-zinc-500 text-center py-10">No attempt answers are available.</p>
              ) : filteredReviewQuestions.length === 0 ? (
                <p className="text-zinc-500 text-center py-10 font-medium text-sm">
                  No questions match this filter category.
                </p>
              ) : (
                filteredReviewQuestions.map((item) => {
                  const options = Array.isArray(item.question.options) ? item.question.options : [];
                  const questionMarks = item.question.marks ?? 1;

                  return (
                    <div key={item.key} className="border border-zinc-200 rounded-2xl p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-zinc-900 text-white font-black text-xs flex items-center justify-center shrink-0 tabular-nums">
                            {item.displayIndex}
                          </span>
                          <span className="text-xs font-black uppercase tracking-wider text-zinc-500">
                            Question {item.displayIndex}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-zinc-100 text-zinc-600 tabular-nums">
                            {questionMarks} {questionMarks === 1 ? "Mark" : "Marks"}
                          </span>
                          <span
                            className={`shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black ${
                              !item.isAnswered
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : item.isCorrect
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {!item.isAnswered ? (
                              <MinusIcon className="w-3 h-3" />
                            ) : item.isCorrect ? (
                              <CheckIcon className="w-3 h-3" />
                            ) : (
                              <XIcon className="w-3 h-3" />
                            )}
                            {!item.isAnswered ? "UNANSWERED" : item.isCorrect ? "CORRECT" : "INCORRECT"}
                          </span>
                        </div>
                      </div>

                      <p className="font-bold text-zinc-900 text-sm sm:text-base leading-relaxed mb-4 break-words">
                        {item.question.text}
                      </p>

                      {item.question.image &&
                        (failedImages[item.key] ? (
                          <div className="w-full max-w-md px-4 py-5 rounded-xl border border-zinc-200 bg-zinc-50 flex flex-col items-center justify-center gap-1.5 text-xs font-medium text-zinc-500 mb-4">
                            <PhotoIcon className="w-5 h-5 text-zinc-400" />
                            <span>Image unavailable</span>
                          </div>
                        ) : (
                          <div className="relative w-full max-w-md h-48 rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 mb-4">
                            <img
                              src={item.question.image}
                              alt={`Question ${item.displayIndex}`}
                              className="w-full h-full object-contain"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [item.key]: true }))
                              }
                            />
                          </div>
                        ))}

                      <div className="grid gap-2">
                        {options.map((option, optionIndex) => {
                          const isSelected = item.selectedOptionIndex === optionIndex;
                          const isCorrect = item.correctOptionIndex === optionIndex;

                          let styleClasses = "bg-zinc-50 border-zinc-200 text-zinc-700";
                          let circleClasses = "bg-zinc-200 text-zinc-700";
                          let badge = null;

                          if (isSelected && isCorrect) {
                            styleClasses = "bg-emerald-50 border-emerald-400 text-emerald-950";
                            circleClasses = "bg-emerald-600 text-white";
                            badge = (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-700 text-white inline-flex items-center gap-1">
                                  <CheckIcon className="w-2.5 h-2.5" />
                                  Student Answer
                                </span>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1">
                                  <CheckIcon className="w-2.5 h-2.5" />
                                  Correct
                                </span>
                              </div>
                            );
                          } else if (isSelected && !isCorrect) {
                            styleClasses = "bg-rose-50 border-rose-400 text-rose-950";
                            circleClasses = "bg-rose-600 text-white";
                            badge = (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white inline-flex items-center gap-1">
                                <XIcon className="w-2.5 h-2.5" />
                                Student Answer (Incorrect)
                              </span>
                            );
                          } else if (isCorrect) {
                            styleClasses = "bg-emerald-50/70 border-emerald-300 text-emerald-950";
                            circleClasses = "bg-emerald-600 text-white";
                            badge = (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-600 text-white inline-flex items-center gap-1">
                                <CheckIcon className="w-2.5 h-2.5" />
                                Correct Answer
                              </span>
                            );
                          }

                          return (
                            <div
                              key={optionIndex}
                              className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm ${styleClasses}`}
                            >
                              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-black shrink-0 ${circleClasses}`}
                                >
                                  {String.fromCharCode(65 + optionIndex)}
                                </span>
                                <span className="font-medium break-words">{option}</span>
                              </div>
                              {badge && <div className="self-start sm:self-auto shrink-0">{badge}</div>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reconduct Confirmation Modal */}
      {reconductTarget && (
        <div
          className="fixed inset-0 z-[110] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reconduct-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !reconducting) setReconductTarget(null);
          }}
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-7 border border-zinc-100">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mb-4">
              <RefreshIcon className="w-6 h-6" />
            </div>
            <h2 id="reconduct-dialog-title" className="text-xl font-black text-zinc-900 mb-2">
              Reconduct Exam?
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6 break-words">
              Allow{" "}
              <span className="font-bold text-zinc-900">
                {reconductTarget.studentName || "this student"}
              </span>{" "}
              to retake this exam? Their current submitted result will be permanently deleted.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setReconductTarget(null)}
                disabled={Boolean(reconducting)}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-700 text-sm font-bold hover:bg-zinc-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReconduct}
                disabled={Boolean(reconducting)}
                className="px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {reconducting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Processing...
                  </>
                ) : (
                  "Yes, Allow Retake"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  color,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color: "blue" | "green" | "violet";
  icon: React.ReactNode;
}) {
  const iconColors = {
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    green: "bg-emerald-50 text-emerald-600 border-emerald-100",
    violet: "bg-violet-50 text-violet-600 border-violet-100",
  };
  const textColors = {
    blue: "text-zinc-900",
    green: "text-emerald-700",
    violet: "text-violet-700",
  };
  return (
    <div className="bg-white border border-zinc-200/80 rounded-2xl p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{label}</div>
        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconColors[color]}`}>
          {icon}
        </div>
      </div>
      <div className={`text-3xl font-black tabular-nums leading-none ${textColors[color]}`}>{value}</div>
      {sub && <div className="text-xs text-zinc-400 font-medium mt-2 tabular-nums">{sub}</div>}
    </div>
  );
}
