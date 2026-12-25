"use client";

import { useState, useEffect, Suspense } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import { formatExamDuration } from "@/lib/formatExamDuration";
import { exportExamToPdf, type ExportQuestion } from "@/lib/exportExamPdf";

interface ExamUser {
  name: string;
  email: string;
  role: string;
}

interface AvailableExam {
  _id: string;
  title: string;
  description?: string;
  duration: number | string | null;
  totalMarks: number;
  batchName?: string;
  isPublic?: boolean;
  eventId?: string | null;
  isAttempted?: boolean;
  showResult?: boolean;
  allowQuestionPaperPdf?: boolean;
  startTime?: string;
  is_mock?: boolean;
  isMockExam?: boolean;
}

function AvailableExamsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId = searchParams.get("eventId");

  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<AvailableExam[]>([]);
  const [user, setUser] = useState<ExamUser | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const handleDownloadQuestionPaper = async (examId: string) => {
    setPdfError(null);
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
        setPdfError(res.data.message || "Unable to download question paper PDF.");
      }
    } catch (err) {
      if (axios.isAxiosError<{ message?: string }>(err)) {
        setPdfError(err.response?.data?.message || "Question paper PDF download is not allowed for this exam.");
      } else {
        setPdfError("Failed to download question paper PDF.");
      }
    } finally {
      setDownloadingPdfId(null);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const userRes = await axios.get<{ success: boolean; user: ExamUser }>(
          `${API_URL}/api/auth/me`,
          { withCredentials: true }
        );
        if (userRes.data.success) {
          setUser(userRes.data.user);
          // Pass eventId query param if available (from SSO redirect)
          const url = eventId
            ? `${API_URL}/api/exam/available?eventId=${eventId}`
            : `${API_URL}/api/exam/available`;
          const examsRes = await axios.get<{ success: boolean; exams: AvailableExam[] }>(
            url,
            { withCredentials: true }
          );
          if (examsRes.data.success) {
            // Strictly show only actual exams; filter out any mock tests
            const actualExamsOnly = (examsRes.data.exams || []).filter(
              (exam) => !exam.is_mock && !exam.isMockExam
            );
            setExams(actualExamsOnly);
          }
        } else {
          router.push("/");
        }
      } catch (err) {
        console.error(err);
        router.push("/");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [router, eventId]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-white font-sans flex flex-col">
      <Navbar user={user} />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar role={user.role} />

        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-6xl mx-auto w-full pb-20">
          <header className="mb-8 md:mb-12 animate-in fade-in slide-in-from-top-4 duration-700">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black uppercase tracking-wider mb-4 border border-blue-100">
              Active Assessments
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-zinc-900 tracking-tight">Available Exams</h1>
            <p className="text-zinc-500 mt-2 font-medium text-base md:text-lg">Select an assessment to begin your session.</p>
          </header>

          {pdfError && (
            <div className="mb-6 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center justify-between gap-3">
              <span>{pdfError}</span>
              <button
                type="button"
                onClick={() => setPdfError(null)}
                aria-label="Dismiss error"
                className="text-red-500 hover:text-red-800 font-bold px-2"
              >
                ×
              </button>
            </div>
          )}

          {exams.length === 0 ? (
            <div className="bg-white rounded-[32px] md:rounded-[40px] p-10 md:p-20 text-center border border-zinc-100 shadow-xl shadow-zinc-200/50 animate-in zoom-in-95 duration-700">
              <div className="text-5xl md:text-7xl mb-6">📭</div>
              <h3 className="text-xl md:text-2xl font-black text-zinc-900 mb-2">No Exams Available</h3>
              <p className="text-zinc-500 text-sm md:text-base font-medium max-w-sm mx-auto">You don&apos;t have any pending assessments assigned to your batches right now.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
              {exams.map((exam) => (
                <div key={exam._id} className="group bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-8 shadow-sm border border-zinc-100 flex flex-col h-full hover:shadow-2xl hover:shadow-zinc-200/50 transition-all duration-500">
                  <div className="flex-grow">
                    <div className="flex justify-between items-start mb-6">
                      {exam.isPublic ? (
                        <span className="px-3 py-1 bg-teal-50 text-teal-600 text-[10px] font-black rounded-full uppercase tracking-wider border border-teal-100 flex items-center gap-1">
                          🌐 Public Test
                        </span>
                      ) : exam.eventId ? (
                        <span className="px-3 py-1 bg-violet-50 text-violet-600 text-[10px] font-black rounded-full uppercase tracking-wider border border-violet-100 flex items-center gap-1">
                          🎫 Event Exam
                        </span>
                      ) : (
                        <span className="px-3 py-1 bg-zinc-50 text-zinc-500 text-[10px] font-black rounded-full uppercase tracking-wider border border-zinc-100 truncate max-w-[150px]">
                          {exam.batchName}
                        </span>
                      )}
                      {exam.isAttempted && (
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-black rounded-full uppercase tracking-wider border border-emerald-100">
                          Completed
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl md:text-2xl font-black text-zinc-900 mb-3 line-clamp-2 leading-tight group-hover:text-blue-600 transition-colors">
                      {exam.title}
                    </h3>
                    {exam.description && (
                      <p className="text-zinc-500 text-xs md:text-sm mb-6 line-clamp-3 leading-relaxed">{exam.description}</p>
                    )}

                    <div className="flex items-center gap-6 text-[10px] md:text-xs font-bold text-zinc-400 mb-8">
                      <div className="flex items-center gap-2">
                        <span className="text-base md:text-lg">⏱️</span> {formatExamDuration(exam.duration)}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-base md:text-lg">🎯</span> {exam.totalMarks} Marks
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {exam.isAttempted ? (
                      <>
                        <span className="w-full py-3 md:py-4 rounded-xl md:rounded-2xl bg-zinc-100 text-zinc-500 font-black text-[10px] md:text-xs text-center block">
                          COMPLETED
                        </span>
                        {exam.showResult && (
                          <Link
                            href={`/dashboard/my-results/${exam._id}`}
                            className="w-full py-3 md:py-4 rounded-xl md:rounded-2xl bg-blue-600 text-white font-black text-[10px] md:text-xs text-center block hover:bg-blue-700 transition-all duration-300 shadow-lg shadow-blue-500/20"
                          >
                            VIEW RESULT
                          </Link>
                        )}
                      </>
                    ) : (
                      <Link
                        href={`/dashboard/exams/${exam._id}`}
                        className="w-full py-3 md:py-4 rounded-xl md:rounded-2xl bg-blue-600 text-white font-black text-[10px] md:text-xs text-center block hover:bg-blue-700 transition-all duration-300 shadow-xl shadow-blue-500/20 active:scale-95"
                      >
                        START EXAM
                      </Link>
                    )}

                    {Boolean(exam.allowQuestionPaperPdf) &&
                      (Boolean(exam.is_mock || exam.isMockExam) ||
                        !exam.startTime ||
                        new Date() >= new Date(exam.startTime)) && (
                        <button
                          type="button"
                          onClick={() => handleDownloadQuestionPaper(exam._id)}
                          disabled={downloadingPdfId === exam._id}
                          className="w-full py-2.5 md:py-3 px-3 rounded-xl md:rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-700 font-bold text-[10px] md:text-xs hover:bg-zinc-900 hover:text-white hover:border-zinc-900 transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {downloadingPdfId === exam._id ? (
                            <>
                              <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                              <span>Preparing PDF...</span>
                            </>
                          ) : (
                            <>
                              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                              <span>Download Question Paper PDF</span>
                            </>
                          )}
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function AvailableExams() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
        </div>
      }
    >
      <AvailableExamsContent />
    </Suspense>
  );
}
