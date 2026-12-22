"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";

interface AdminUser {
  name: string;
  email: string;
  role: string;
}

interface CourseItem {
  _id: string;
  title: string;
}

interface BatchItem {
  _id: string;
  name: string;
  students?: Array<{ _id: string; name?: string; email?: string }>;
}

interface ExamItem {
  _id: string;
  title: string;
  description?: string;
  duration?: number;
  passingScore?: number;
  totalMarks?: number;
  isActive?: boolean;
  isPublic?: boolean;
  isMockExam?: boolean;
  is_mock?: boolean;
  eventId?: string | null;
  batchIds?: string[];
  createdAt?: string;
}

type ViewMode = "batch" | "all";
type ExamTypeFilter = "all" | "public" | "event" | "mock" | "batch";

const getExamType = (exam: ExamItem): Exclude<ExamTypeFilter, "all"> => {
  if (exam.isMockExam || exam.is_mock) return "mock";
  if (exam.eventId) return "event";
  if (exam.isPublic) return "public";
  return "batch";
};

const getExamTypeBadge = (exam: ExamItem) => {
  const type = getExamType(exam);
  if (type === "mock") {
    return { label: "Mock", className: "bg-violet-50 text-violet-700 border border-violet-200" };
  }
  if (type === "event") {
    return { label: "Event", className: "bg-amber-50 text-amber-700 border border-amber-200" };
  }
  if (type === "public") {
    return { label: "Public", className: "bg-blue-50 text-blue-700 border border-blue-200" };
  }
  return { label: "Batch", className: "bg-zinc-100 text-zinc-600 border border-zinc-200" };
};

const formatDate = (date?: string) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

function AlertIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function BookOpenIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
  );
}

function UsersIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function ClockIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function AwardIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
    </svg>
  );
}

function FolderIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  );
}

function InboxIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
    </svg>
  );
}

function AcademicCapIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 14l9-5-9-5-9 5 9 5z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
    </svg>
  );
}

function SearchIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
    </svg>
  );
}

function XIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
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

export default function AdminResults() {
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("batch");

  // Course / Batch mode
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [loadingExams, setLoadingExams] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);

  // All / Public / Event / Mock mode
  const [allExams, setAllExams] = useState<ExamItem[]>([]);
  const [allExamsLoaded, setAllExamsLoaded] = useState(false);
  const [loadingAllExams, setLoadingAllExams] = useState(false);
  const [allExamsError, setAllExamsError] = useState<string | null>(null);
  const [examTypeFilter, setExamTypeFilter] = useState<ExamTypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Request counters to prevent stale responses overwriting newer selections
  const batchRequestId = useRef(0);
  const examRequestId = useRef(0);

  const fetchCourses = useCallback(async () => {
    setLoadingCourses(true);
    setBatchError(null);
    try {
      const coursesRes = await axios.get<{ success: boolean; courses: CourseItem[]; message?: string }>(
        `${API_URL}/api/exam/courses`,
        { withCredentials: true }
      );
      if (coursesRes.data.success) {
        setCourses(coursesRes.data.courses || []);
      } else {
        setBatchError(coursesRes.data.message || "Failed to load courses.");
      }
    } catch (err) {
      if (axios.isAxiosError<{ message?: string }>(err)) {
        if (err.response?.status === 401) {
          router.push("/");
          return;
        }
        setBatchError(err.response?.data?.message || "Failed to load courses. Please try again.");
      } else {
        setBatchError("Failed to load courses. Please try again.");
      }
    } finally {
      setLoadingCourses(false);
    }
  }, [router]);

  const fetchAllExams = useCallback(async () => {
    setLoadingAllExams(true);
    setAllExamsError(null);
    try {
      const res = await axios.get<{ success: boolean; exams: ExamItem[]; message?: string }>(
        `${API_URL}/api/exam/admin/all`,
        { withCredentials: true }
      );
      if (res.data.success) {
        setAllExams(res.data.exams || []);
        setAllExamsLoaded(true);
      } else {
        setAllExamsError(res.data.message || "Failed to load exams.");
      }
    } catch (err) {
      if (axios.isAxiosError<{ message?: string }>(err)) {
        if (err.response?.status === 401) {
          router.push("/");
          return;
        }
        setAllExamsError(err.response?.data?.message || "Failed to load exams. Please try again.");
      } else {
        setAllExamsError("Failed to load exams. Please try again.");
      }
    } finally {
      setLoadingAllExams(false);
    }
  }, [router]);

  const init = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const userRes = await axios.get<{ success: boolean; user: AdminUser }>(
        `${API_URL}/api/auth/me`,
        { withCredentials: true }
      );
      if (
        userRes.data.success &&
        (userRes.data.user.role === "admin" || userRes.data.user.role === "trainer")
      ) {
        setUser(userRes.data.user);
        await fetchCourses();
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      if (axios.isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
        router.push("/dashboard");
        return;
      }
      setAuthError("Unable to verify your session. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [router, fetchCourses]);

  useEffect(() => {
    init();
  }, [init]);

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === "all" && !allExamsLoaded && !loadingAllExams) {
      fetchAllExams();
    }
  };

  const PUBLIC_TESTS_OPTION = "__public__";

  const handleCourseChange = async (courseId: string) => {
    setSelectedCourseId(courseId);
    setSelectedBatchId("");
    setBatches([]);
    setExams([]);
    setBatchError(null);
    const reqId = ++batchRequestId.current;
    examRequestId.current += 1;
    setLoadingExams(false);

    if (!courseId) {
      setLoadingBatches(false);
      return;
    }

    if (courseId === PUBLIC_TESTS_OPTION) {
      const publicReqId = ++examRequestId.current;
      setLoadingBatches(false);
      setLoadingExams(true);
      try {
        const res = await axios.get<{ success: boolean; exams: ExamItem[]; message?: string }>(
          `${API_URL}/api/exam/admin/all`,
          { withCredentials: true }
        );
        if (publicReqId !== examRequestId.current) return;
        if (res.data.success) {
          setExams((res.data.exams || []).filter((e) => e.isPublic));
        } else {
          setBatchError(res.data.message || "Failed to load public tests.");
        }
      } catch (err) {
        if (publicReqId !== examRequestId.current) return;
        if (axios.isAxiosError<{ message?: string }>(err)) {
          if (err.response?.status === 401) {
            router.push("/");
            return;
          }
          setBatchError(err.response?.data?.message || "Failed to load public tests.");
        } else {
          setBatchError("Failed to load public tests.");
        }
      } finally {
        if (publicReqId === examRequestId.current) {
          setLoadingExams(false);
        }
      }
      return;
    }

    setLoadingBatches(true);
    try {
      const res = await axios.get<{ success: boolean; batches: BatchItem[]; message?: string }>(
        `${API_URL}/api/exam/batches/${courseId}`,
        { withCredentials: true }
      );
      if (reqId !== batchRequestId.current) return;
      if (res.data.success) {
        setBatches(res.data.batches || []);
      } else {
        setBatchError(res.data.message || "Failed to load batches.");
      }
    } catch (err) {
      if (reqId !== batchRequestId.current) return;
      if (axios.isAxiosError<{ message?: string }>(err)) {
        if (err.response?.status === 401) {
          router.push("/");
          return;
        }
        setBatchError(err.response?.data?.message || "Failed to load batches.");
      } else {
        setBatchError("Failed to load batches.");
      }
    } finally {
      if (reqId === batchRequestId.current) {
        setLoadingBatches(false);
      }
    }
  };

  const handleBatchChange = async (batchId: string) => {
    setSelectedBatchId(batchId);
    setExams([]);
    setBatchError(null);
    const reqId = ++examRequestId.current;

    if (!batchId) {
      setLoadingExams(false);
      return;
    }

    setLoadingExams(true);
    try {
      const res = await axios.get<{ success: boolean; exams: ExamItem[]; message?: string }>(
        `${API_URL}/api/exam/admin/exams-by-batch/${batchId}`,
        { withCredentials: true }
      );
      if (reqId !== examRequestId.current) return;
      if (res.data.success) {
        setExams(res.data.exams || []);
      } else {
        setBatchError(res.data.message || "Failed to load exams.");
      }
    } catch (err) {
      if (reqId !== examRequestId.current) return;
      if (axios.isAxiosError<{ message?: string }>(err)) {
        if (err.response?.status === 401) {
          router.push("/");
          return;
        }
        setBatchError(err.response?.data?.message || "Failed to load exams.");
      } else {
        setBatchError("Failed to load exams.");
      }
    } finally {
      if (reqId === examRequestId.current) {
        setLoadingExams(false);
      }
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
          <p className="text-sm text-zinc-500 mb-6">{authError || "Please sign in as an admin or trainer."}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={init}
              className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="px-5 py-2.5 bg-zinc-100 text-zinc-700 rounded-xl font-bold text-sm hover:bg-zinc-200 transition-all"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedBatch = batches.find((b) => b._id === selectedBatchId);
  const isPublicSelected = selectedCourseId === PUBLIC_TESTS_OPTION;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAllExams = allExams.filter((exam) => {
    const type = getExamType(exam);
    if (examTypeFilter !== "all" && type !== examTypeFilter) return false;
    if (normalizedQuery) {
      const title = (exam.title || "").toLowerCase();
      const desc = (exam.description || "").toLowerCase();
      if (!title.includes(normalizedQuery) && !desc.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const typeCounts = {
    all: allExams.length,
    public: allExams.filter((e) => getExamType(e) === "public").length,
    event: allExams.filter((e) => getExamType(e) === "event").length,
    mock: allExams.filter((e) => getExamType(e) === "mock").length,
    batch: allExams.filter((e) => getExamType(e) === "batch").length,
  };

  const renderExamCard = (exam: ExamItem, showTypeBadge: boolean) => {
    const typeBadge = getExamTypeBadge(exam);
    return (
      <button
        type="button"
        key={exam._id}
        onClick={() => router.push(`/dashboard/results/${exam._id}`)}
        className="text-left bg-white border border-zinc-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-blue-400 transition-all group flex flex-col justify-between"
      >
        <div>
          <div className="flex items-start justify-between gap-2 mb-3">
            <h3 className="font-bold text-zinc-900 group-hover:text-blue-600 transition-colors line-clamp-2 break-words">
              {exam.title}
            </h3>
            <span
              className={`flex-shrink-0 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                exam.isActive
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-zinc-100 text-zinc-500 border border-zinc-200"
              }`}
            >
              {exam.isActive ? "Active" : "Inactive"}
            </span>
          </div>

          {showTypeBadge && (
            <div className="mb-3">
              <span
                className={`inline-flex items-center text-[11px] font-bold px-2.5 py-0.5 rounded-full ${typeBadge.className}`}
              >
                {typeBadge.label} Exam
              </span>
            </div>
          )}

          {exam.description && (
            <p className="text-sm text-zinc-500 mb-3 line-clamp-2 break-words">{exam.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 font-medium tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="w-3.5 h-3.5 text-zinc-400" />
              {exam.duration ?? 0} min
            </span>
            <span className="inline-flex items-center gap-1">
              <AwardIcon className="w-3.5 h-3.5 text-zinc-400" />
              Pass: {exam.passingScore ?? 0}/{exam.totalMarks ?? 0}
            </span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400 tabular-nums">{formatDate(exam.createdAt)}</span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 group-hover:underline whitespace-nowrap">
            <span>View Results</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="h-screen overflow-hidden bg-white font-sans flex flex-col">
      <Navbar user={user} />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar role={user.role} />

        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-7xl mx-auto w-full">
          {/* Header */}
          <header className="mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-zinc-900 tracking-tight">
                Results
              </h1>
              <p className="text-zinc-500 mt-1 text-sm md:text-base">
                Browse exam results by course &amp; batch, or view your public, event, and mock exams.
              </p>
            </div>
          </header>

          {/* View Mode Toggle */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <button
              type="button"
              onClick={() => handleViewModeChange("batch")}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                viewMode === "batch"
                  ? "bg-zinc-900 text-white shadow-sm"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              By Course &amp; Batch
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange("all")}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                viewMode === "all"
                  ? "bg-zinc-900 text-white shadow-sm"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              All / Public / Event / Mock Exams
            </button>
          </div>

          {viewMode === "batch" ? (
            <>
              {/* Filter Row */}
              <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-4 sm:p-6 mb-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Course Dropdown */}
                  <div>
                    <label
                      htmlFor="course-select"
                      className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2"
                    >
                      Course
                    </label>
                    <div className="relative">
                      <select
                        id="course-select"
                        value={selectedCourseId}
                        onChange={(e) => handleCourseChange(e.target.value)}
                        disabled={loadingCourses}
                        className="w-full appearance-none px-4 py-3 pr-10 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value="">
                          {loadingCourses
                            ? "Loading courses..."
                            : courses.length === 0
                            ? "— No courses found —"
                            : "— Select a Course —"}
                        </option>
                        <option value={PUBLIC_TESTS_OPTION}>Public Tests</option>
                        {courses.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                        {loadingCourses || loadingBatches ? (
                          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <svg className="w-4 h-4 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Batch Dropdown */}
                  <div>
                    <label
                      htmlFor="batch-select"
                      className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2"
                    >
                      Batch
                    </label>
                    <div className="relative">
                      <select
                        id="batch-select"
                        value={selectedBatchId}
                        onChange={(e) => handleBatchChange(e.target.value)}
                        disabled={!selectedCourseId || isPublicSelected || loadingBatches || batches.length === 0}
                        className="w-full appearance-none px-4 py-3 pr-10 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="">
                          {isPublicSelected
                            ? "— Not required for Public Tests —"
                            : !selectedCourseId
                            ? "— Select a course first —"
                            : loadingBatches
                            ? "Loading batches..."
                            : batches.length === 0
                            ? "— No batches found —"
                            : "— Select a Batch —"}
                        </option>
                        {batches.map((b) => (
                          <option key={b._id} value={b._id}>
                            {b.name} ({b.students?.length ?? 0} students)
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                        {loadingExams ? (
                          <div className="w-4 h-4 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <svg className="w-4 h-4 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Selected info chips */}
                {(selectedCourseId || selectedBatchId) && (
                  <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-zinc-100">
                    <span className="text-xs text-zinc-400">Filtering by:</span>
                    {selectedCourseId && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-100">
                        <BookOpenIcon className="w-3.5 h-3.5" />
                        {isPublicSelected
                          ? "Public Tests"
                          : courses.find((c) => c._id === selectedCourseId)?.title}
                      </span>
                    )}
                    {selectedBatchId && selectedBatch && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold border border-violet-100">
                        <UsersIcon className="w-3.5 h-3.5" />
                        {selectedBatch.name}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        batchRequestId.current += 1;
                        examRequestId.current += 1;
                        setSelectedCourseId("");
                        setSelectedBatchId("");
                        setBatches([]);
                        setExams([]);
                        setLoadingBatches(false);
                        setLoadingExams(false);
                        setBatchError(null);
                      }}
                      className="ml-auto inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-500 transition-colors font-medium"
                    >
                      <XIcon className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* Error banner */}
              {batchError && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <AlertIcon className="w-4 h-4 shrink-0" />
                    <span>{batchError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedBatchId) handleBatchChange(selectedBatchId);
                      else if (selectedCourseId) handleCourseChange(selectedCourseId);
                      else fetchCourses();
                    }}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* No batches message */}
              {selectedCourseId && !isPublicSelected && !loadingBatches && batches.length === 0 && !batchError && (
                <div className="bg-white rounded-2xl border border-zinc-200/80 p-8 md:p-10 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto mb-3">
                    <FolderIcon className="w-7 h-7" />
                  </div>
                  <p className="font-semibold text-zinc-800">No batches found for this course</p>
                  <p className="text-sm text-zinc-500 mt-1">
                    Looking for a Public, Event, or Mock exam? Switch to{" "}
                    <button
                      type="button"
                      onClick={() => handleViewModeChange("all")}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      All / Public / Event / Mock Exams
                    </button>
                    .
                  </p>
                </div>
              )}

              {/* Exam Cards */}
              {(selectedBatchId || isPublicSelected) && (
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">
                    {isPublicSelected ? "Public Tests" : "Exams"}
                  </h2>

                  {loadingExams ? (
                    <div className="flex items-center gap-2 text-zinc-400 text-sm">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      Loading exams...
                    </div>
                  ) : exams.length === 0 ? (
                    !batchError && (
                      <div className="bg-white rounded-2xl border border-zinc-200/80 p-10 text-center">
                        <div className="w-14 h-14 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto mb-3">
                          <InboxIcon className="w-7 h-7" />
                        </div>
                        <p className="font-semibold text-zinc-800">
                          {isPublicSelected ? "No public tests found" : "No exams found for this batch"}
                        </p>
                        <p className="text-sm text-zinc-500 mt-1">
                          {isPublicSelected
                            ? "Create an exam with Public Test enabled to view its results here."
                            : "Try selecting a different batch or course."}
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {exams.map((exam) => renderExamCard(exam, false))}
                    </div>
                  )}
                </div>
              )}

              {/* Initial empty state */}
              {!selectedCourseId && !batchError && (
                <div className="flex flex-col items-center justify-center py-14 md:py-20 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mb-4">
                    <AcademicCapIcon className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-zinc-800 mb-2">Select a Course to Begin</h3>
                  <p className="text-zinc-500 text-sm max-w-md">
                    Choose a course and batch above, or switch to{" "}
                    <button
                      type="button"
                      onClick={() => handleViewModeChange("all")}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      All / Public / Event / Mock Exams
                    </button>{" "}
                    to find exams without a batch.
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Search & Type Filters */}
              <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-4 sm:p-6 mb-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1">
                    <SearchIcon className="w-4 h-4 text-zinc-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search exams by title or description..."
                      className="w-full pl-10 pr-10 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                      >
                        <XIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={fetchAllExams}
                    disabled={loadingAllExams}
                    className="shrink-0 px-4 py-3 rounded-xl border border-zinc-200 bg-white text-zinc-700 text-sm font-bold hover:bg-zinc-50 transition-colors disabled:opacity-60"
                  >
                    {loadingAllExams ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {(
                    [
                      { id: "all", label: `All (${typeCounts.all})` },
                      { id: "public", label: `Public (${typeCounts.public})` },
                      { id: "event", label: `Event (${typeCounts.event})` },
                      { id: "mock", label: `Mock (${typeCounts.mock})` },
                      { id: "batch", label: `Batch (${typeCounts.batch})` },
                    ] as Array<{ id: ExamTypeFilter; label: string }>
                  ).map((chip) => (
                    <button
                      type="button"
                      key={chip.id}
                      onClick={() => setExamTypeFilter(chip.id)}
                      className={`whitespace-nowrap shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-all tabular-nums ${
                        examTypeFilter === chip.id
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-zinc-50 text-zinc-600 border border-zinc-200 hover:bg-zinc-100"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <p className="text-xs text-zinc-400">
                  Shows exams created by your account, including Public, Event, and Mock exams not tied to a batch.
                </p>
              </div>

              {allExamsError && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <AlertIcon className="w-4 h-4 shrink-0" />
                    <span>{allExamsError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={fetchAllExams}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              )}

              {loadingAllExams ? (
                <div className="flex items-center justify-center gap-2 text-zinc-400 text-sm py-14">
                  <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  Loading exams...
                </div>
              ) : filteredAllExams.length === 0 ? (
                !allExamsError && (
                  <div className="bg-white rounded-2xl border border-zinc-200/80 p-10 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto mb-3">
                      <InboxIcon className="w-7 h-7" />
                    </div>
                    <p className="font-semibold text-zinc-800">
                      {allExams.length === 0 ? "No exams created yet" : "No exams match your filter"}
                    </p>
                    <p className="text-sm text-zinc-500 mt-1">
                      {allExams.length === 0
                        ? "Create an exam first, or use the Course & Batch tab."
                        : "Try clearing the search query or selecting another exam type."}
                    </p>
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredAllExams.map((exam) => renderExamCard(exam, true))}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
