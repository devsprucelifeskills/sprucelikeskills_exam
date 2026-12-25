"use client";

import { useState, useEffect, useRef, useMemo, use } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface Answer {
  questionIndex: number | string;
  selectedOptionIndex: number;
}

const MAX_VIOLATIONS = 3;

function InstructionItem({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="flex gap-4">
      <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-2xl flex-shrink-0 shadow-sm border border-slate-100">
        {icon}
      </div>
      <div>
        <h3 className="font-bold text-slate-900 mb-1">{title}</h3>
        <p className="text-slate-500 text-xs leading-relaxed font-medium">{desc}</p>
      </div>
    </div>
  );
}

export default function TakeExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [exam, setExam] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [phase, setPhase] = useState<"waiting" | "instructions" | "exam" | "ended">("waiting");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [reviewIndices, setReviewIndices] = useState<(number | string)[]>([]);
  const [examStartedAt, setExamStartedAt] = useState<string | null>(null);

  // Anti-Cheating States & Refs
  const [warningsCount, setWarningsCount] = useState<number>(0);
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false);
  const [warningMessage, setWarningMessage] = useState<string>("");

  const warningsCountRef = useRef<number>(0);
  const isWarningModalOpenRef = useRef<boolean>(false);
  const isSubmittingOrEndedRef = useRef<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const answersRef = useRef<Answer[]>([]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const answerMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of answers) {
      map.set(String(a.questionIndex), a.selectedOptionIndex);
    }
    return map;
  }, [answers]);

  const reviewSet = useMemo(() => {
    return new Set<string>(reviewIndices.map((i) => String(i)));
  }, [reviewIndices]);

  useEffect(() => {
    warningsCountRef.current = warningsCount;
  }, [warningsCount]);

  useEffect(() => {
    isSubmittingOrEndedRef.current = submitting || !!result || phase === "ended";
  }, [submitting, result, phase]);


  // --- TIME SYNC -------------------------------------------------------------
  // clockOffsetRef stores (serverTime - clientTime) in ms. We compute this once
  // when the exam loads (and refresh it periodically below), then use
  // getServerNow() everywhere we previously used `new Date()` for "now".
  // This means a student changing their device clock no longer affects the
  // countdown, the phase transitions, or the auto-submit trigger.
  const clockOffsetRef = useRef(0);

  const getServerNow = () => Date.now() + clockOffsetRef.current;

  const applyServerTimeFromResponse = (res: any) => {
    // Prefer an explicit serverTime field in the JSON body if the backend sends one.
    // Falls back to the HTTP `Date` response header (sent automatically by virtually
    // every server) if no explicit field is present.
    const serverTimeRaw = res?.data?.serverTime || res?.headers?.date;
    if (serverTimeRaw) {
      const serverTime = new Date(serverTimeRaw).getTime();
      if (!Number.isNaN(serverTime)) {
        clockOffsetRef.current = serverTime - Date.now();
      }
    }
  };
  // -----------------------------------------------------------------------------

  useEffect(() => {
    const fetchExam = async () => {
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await axios.get(`${API_URL}/api/exam/${id}`, { withCredentials: true, headers });

        applyServerTimeFromResponse(res);

        if (res.data.success) {
          const rawExam = res.data.exam;
          const normalizedQuestions = (rawExam?.questions || []).map((q: any, idx: number) => ({
            ...q,
            id: q.id !== undefined && q.id !== null ? q.id : (q._id ? q._id : idx)
          }));
          setExam({ ...rawExam, questions: normalizedQuestions });

          // --- HYDRATION: Load saved progress from LocalStorage ---
          const storedReconductId = localStorage.getItem(`exam_reconductId_${id}`);
          const isNewReconduct =
            !!rawExam?.isReconduct &&
            !!rawExam?.reconductId &&
            storedReconductId !== String(rawExam.reconductId);

          if (isNewReconduct) {
            localStorage.removeItem(`exam_progress_${id}`);
            localStorage.removeItem(`exam_review_${id}`);
            localStorage.removeItem(`exam_startedAt_${id}`);
            localStorage.setItem(`exam_reconductId_${id}`, String(rawExam.reconductId));
            setAnswers([]);
            setReviewIndices([]);
            setExamStartedAt(null);
          }

          if (!isNewReconduct) {
            const savedAnswers = localStorage.getItem(`exam_progress_${id}`);
            const savedReview = localStorage.getItem(`exam_review_${id}`);
            const savedStartedAt = localStorage.getItem(`exam_startedAt_${id}`);

            if (rawExam?.isReconduct && rawExam?.reconductStartedAt) {
              setExamStartedAt(rawExam.reconductStartedAt);
              localStorage.setItem(`exam_startedAt_${id}`, rawExam.reconductStartedAt);
            } else if (savedStartedAt) {
              setExamStartedAt(savedStartedAt);
            }
            if (savedAnswers) {
              try {
                const parsed = JSON.parse(savedAnswers);
                if (Array.isArray(parsed)) {
                  // Filter out corrupted answers where questionIndex was null or undefined
                  const cleanAnswers = parsed.filter(
                    (a: any) => a && a.questionIndex !== undefined && a.questionIndex !== null
                  );
                  setAnswers(cleanAnswers);
                  if (cleanAnswers.length !== parsed.length) {
                    localStorage.setItem(`exam_progress_${id}`, JSON.stringify(cleanAnswers));
                  }
                }
              } catch (e) {
                console.error("Failed to parse saved answers", e);
              }
            }
            if (savedReview) {
              try {
                const parsed = JSON.parse(savedReview);
                if (Array.isArray(parsed)) {
                  const cleanReview = parsed.filter(
                    (i: any) => i !== undefined && i !== null
                  );
                  setReviewIndices(cleanReview);
                }
              } catch (e) {
                console.error("Failed to parse saved review indices", e);
              }
            }
          } else if (rawExam?.reconductStartedAt) {
            setExamStartedAt(rawExam.reconductStartedAt);
            localStorage.setItem(`exam_startedAt_${id}`, rawExam.reconductStartedAt);
          }
          // ------------------------------------------------------

          // Initial phase check (now anchored to server time, not the device clock)
          const isMock = !!(res.data.exam.isMockExam || res.data.exam.is_mock);
          const isReconduct = !!res.data.exam.isReconduct;
          const startTime = new Date(res.data.exam.startTime).getTime();
          const hasEndTime = res.data.exam.endTime !== null && res.data.exam.endTime !== undefined;
          const endTime = hasEndTime ? new Date(res.data.exam.endTime).getTime() : null;
          const currentTime = getServerNow();

          if (isMock) {
            setPhase("instructions");
          } else if (isReconduct && !hasEndTime) {
            setPhase("instructions");
            setTimeLeft((res.data.exam.duration || 60) * 60);
          } else if (currentTime < startTime) {
            setPhase("waiting");
          } else if (endTime !== null && currentTime > endTime) {
            setPhase("ended");
          } else {
            setPhase("instructions");
          }
        }
      } catch (err: any) {
        alert(err.response?.data?.message || "Failed to load exam");
        router.push("/dashboard/exams");
      } finally {
        setLoading(false);
      }
    };
    fetchExam();
  }, [id, router]);

  // --- PERIODIC RESYNC ---------------------------------------------------------
  // Refreshes the server/client offset every couple of minutes while the exam is
  // active, so small clock drift over a long exam doesn't accumulate. Failures
  // here aren't fatal -- we just keep using the last known offset.
  useEffect(() => {
    if (phase !== "exam") return;

    const resync = async () => {
      try {
        const res = await axios.get(`${API_URL}/ping`, { timeout: 5000 });
        applyServerTimeFromResponse(res);
      } catch (e) {
        console.error("Time resync failed, keeping last known offset", e);
      }
    };

    const resyncInterval = setInterval(resync, 2 * 60 * 1000); // every 2 minutes
    return () => clearInterval(resyncInterval);
  }, [phase, id]);
  // -----------------------------------------------------------------------------

  useEffect(() => {
    if (!exam || result) return;
    const isMock = !!(exam.isMockExam || exam.is_mock);

    const timer = setInterval(() => {
      const currentTimeMs = getServerNow();

      if (isMock) {
        if (phase === "exam") {
          const startRef = examStartedAt || localStorage.getItem(`exam_startedAt_${id}`);
          if (startRef) {
            const elapsedSeconds = Math.floor((currentTimeMs - new Date(startRef).getTime()) / 1000);
            const totalSeconds = (exam.duration || 60) * 60;
            const remaining = Math.max(0, totalSeconds - elapsedSeconds);
            setTimeLeft((prev) => (prev === remaining ? prev : remaining));

            if (remaining <= 0) {
              clearInterval(timer);
              submitExam(true);
            }
          } else {
            const fallback = (exam.duration || 60) * 60;
            setTimeLeft((prev) => (prev === fallback ? prev : fallback));
          }
        } else {
          const fallback = (exam.duration || 60) * 60;
          setTimeLeft((prev) => (prev === fallback ? prev : fallback));
        }
      } else {
        const isReconduct = !!exam.isReconduct;
        const hasEndTime = exam.endTime !== null && exam.endTime !== undefined;
        if (isReconduct && !hasEndTime) {
          const fallback = (exam.duration || 60) * 60;
          setTimeLeft((prev) => (prev === fallback ? prev : fallback));
          return;
        }

        const startTime = new Date(exam.startTime).getTime();
        const endTime = new Date(exam.endTime).getTime();

        if (currentTimeMs < startTime) {
          setPhase((prev) => (prev === "waiting" ? prev : "waiting"));
        } else if (currentTimeMs >= startTime && currentTimeMs <= endTime) {
          if (phase === "waiting") {
            setPhase("instructions");
          }

          const secondsLeft = Math.max(0, Math.floor((endTime - currentTimeMs) / 1000));
          setTimeLeft((prev) => (prev === secondsLeft ? prev : secondsLeft));

          if (secondsLeft <= 0) {
            clearInterval(timer);
            submitExam(true);
          }
        } else if (currentTimeMs > endTime) {
          clearInterval(timer);
          if (phase === "exam") {
            submitExam(true);
          }
          setPhase("ended");
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [exam, result, phase, examStartedAt, id]);

  const handleOptionSelect = (questionIndex: number | string, optionIndex: number) => {
    if (questionIndex === undefined || questionIndex === null) return;
    setAnswers((prev) => {
      const existing = prev.findIndex((a) => String(a.questionIndex) === String(questionIndex));
      let updated: Answer[];
      if (existing !== -1) {
        updated = prev.map((a, idx) =>
          idx === existing ? { ...a, selectedOptionIndex: optionIndex } : a
        );
      } else {
        updated = [...prev, { questionIndex, selectedOptionIndex: optionIndex }];
      }
      answersRef.current = updated;
      try {
        localStorage.setItem(`exam_progress_${id}`, JSON.stringify(updated));
      } catch (e) {
        console.error("Failed to save progress to localStorage", e);
      }
      return updated;
    });
  };

  const toggleReview = (index: number | string) => {
    if (index === undefined || index === null) return;
    setReviewIndices(prev => {
      const updated = prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index];
      localStorage.setItem(`exam_review_${id}`, JSON.stringify(updated));
      return updated;
    });
  };

  const enterFullscreen = () => {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    }
  };

  const triggerViolation = (reason: string) => {
    if (phase !== "exam" || !exam?.enableAntiCheating || isSubmittingOrEndedRef.current) return;
    if (isWarningModalOpenRef.current) return;

    const nextCount = warningsCountRef.current + 1;
    warningsCountRef.current = nextCount;
    setWarningsCount(nextCount);

    if (nextCount >= MAX_VIOLATIONS) {
      setWarningMessage(`Repeated anti-cheating violations detected due to ${reason}. Your exam is being automatically submitted.`);
      setShowWarningModal(true);
      isWarningModalOpenRef.current = true;
      submitExam(true);
    } else {
      setWarningMessage(`${reason} detected! Please return to the exam. Further violations will result in automatic exam submission.`);
      setShowWarningModal(true);
      isWarningModalOpenRef.current = true;
    }
  };

  useEffect(() => {
    if (phase !== "exam" || !exam?.enableAntiCheating) return;

    const preventDefault = (e: Event) => e.preventDefault();
    window.addEventListener("contextmenu", preventDefault);
    window.addEventListener("copy", preventDefault);
    window.addEventListener("cut", preventDefault);
    window.addEventListener("paste", preventDefault);
    window.addEventListener("selectstart", preventDefault);
    window.addEventListener("dragstart", preventDefault);

    return () => {
      window.removeEventListener("contextmenu", preventDefault);
      window.removeEventListener("copy", preventDefault);
      window.removeEventListener("cut", preventDefault);
      window.removeEventListener("paste", preventDefault);
      window.removeEventListener("selectstart", preventDefault);
      window.removeEventListener("dragstart", preventDefault);
    };
  }, [phase, exam?.enableAntiCheating]);

  useEffect(() => {
    if (phase !== "exam" || !exam?.enableAntiCheating) return;

    const handleFullscreenChange = () => {
      const isFull = !!document.fullscreenElement;
      if (!isFull && !isSubmittingOrEndedRef.current) {
        triggerViolation("Fullscreen exit");
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && !isSubmittingOrEndedRef.current) {
        triggerViolation("Tab switching / Window minimization");
      }
    };

    const handleBlur = () => {
      if (!isSubmittingOrEndedRef.current) {
        triggerViolation("Window focus loss / Tab switching");
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
    };
  }, [phase, exam?.enableAntiCheating]);

  const startExamWithFullscreen = async () => {
    if (exam?.enableAntiCheating) {
      enterFullscreen();
    }
    if (exam?.isReconduct) {
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await axios.post(`${API_URL}/api/exam/${id}/start`, {}, { withCredentials: true, headers });
        applyServerTimeFromResponse(res);
        if (res.data.success) {
          if (res.data.endTime) {
            setExam((prev: any) => prev ? { ...prev, endTime: res.data.endTime, reconductStartedAt: res.data.startedAt } : prev);
          }
          if (res.data.startedAt) {
            localStorage.setItem(`exam_startedAt_${id}`, res.data.startedAt);
            setExamStartedAt(res.data.startedAt);
          }
        }
      } catch (err: any) {
        alert(err.response?.data?.message || "Failed to start reconduct exam");
        return;
      }
    } else {
      const isMock = !!(exam?.isMockExam || exam?.is_mock);
      const existing = localStorage.getItem(`exam_startedAt_${id}`);
      if (existing) {
        if (isMock) {
          const elapsedSeconds = Math.floor((getServerNow() - new Date(existing).getTime()) / 1000);
          const totalSeconds = (exam?.duration || 60) * 60;
          if (totalSeconds - elapsedSeconds <= 0) {
            const freshStart = new Date(getServerNow()).toISOString();
            localStorage.setItem(`exam_startedAt_${id}`, freshStart);
            setExamStartedAt(freshStart);
          } else {
            setExamStartedAt(existing);
          }
        } else {
          setExamStartedAt(existing);
        }
      } else {
        const now = new Date().toISOString();
        localStorage.setItem(`exam_startedAt_${id}`, now);
        setExamStartedAt(now);
      }
    }
    setPhase("exam");
  };

  const submitExam = async (isAutoSubmit = false) => {
    if (isSubmittingRef.current) return;
    const latestAnswers = answersRef.current;

    if (!isAutoSubmit && latestAnswers.length < (exam?.questions?.length || 0)) {
      const ok = window.confirm("You have unanswered questions. Submit anyway?");
      if (!ok) return;
    }

    isSubmittingRef.current = true;
    isSubmittingOrEndedRef.current = true;
    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const startedRef = examStartedAt || localStorage.getItem(`exam_startedAt_${id}`);
      const res = await axios.post(
        `${API_URL}/api/exam/${id}/submit`,
        { answers: latestAnswers, startedAt: startedRef },
        { withCredentials: true, headers }
      );
      if (res.data.success) {
        localStorage.removeItem(`exam_progress_${id}`);
        localStorage.removeItem(`exam_review_${id}`);
        localStorage.removeItem(`exam_startedAt_${id}`);
        localStorage.removeItem(`exam_reconductId_${id}`);
        // Exit fullscreen after a successful submission so the browser returns to normal mode.
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(e => console.error(e));
        }
        setResult(res.data.result);
        setShowSubmitModal(true);
      } else {
        isSubmittingRef.current = false;
        isSubmittingOrEndedRef.current = false;
        alert(res.data.message || "Failed to submit exam");
      }
    } catch (err: any) {
      isSubmittingRef.current = false;
      isSubmittingOrEndedRef.current = false;
      alert(err.response?.data?.message || "Failed to submit exam");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !exam) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-slate-500 font-bold animate-pulse">Loading secure environment...</p>
      </div>
    );
  }

  if (phase === "waiting") {
    const startTime = new Date(exam.startTime);
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl bg-white rounded-[40px] shadow-2xl shadow-slate-200 border border-slate-100 overflow-hidden">
          <div className="p-12 text-center">
            <div className="w-24 h-24 bg-blue-50 text-blue-600 rounded-[32px] flex items-center justify-center mx-auto mb-8 shadow-inner">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">Exam hasn't started yet</h1>
            <p className="text-slate-500 mb-8 text-lg font-medium leading-relaxed">This exam is scheduled to start on <br/><span className="text-blue-600 font-bold">{startTime.toLocaleString()}</span></p>
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
              <span className="text-sm font-bold text-slate-600">Waiting for start time...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "ended") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl bg-white rounded-[40px] shadow-2xl shadow-slate-200 border border-slate-100 overflow-hidden">
          <div className="p-12 text-center">
            <div className="w-24 h-24 bg-rose-50 text-rose-500 rounded-[32px] flex items-center justify-center mx-auto mb-8 shadow-inner">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">Exam has ended</h1>
            <p className="text-slate-500 mb-8 text-lg font-medium">The submission window for this exam is now closed.</p>
            <button onClick={() => router.push("/dashboard/exams")} className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-blue-600 transition-all">Back to Exams</button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "instructions") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
        <div
          key="instructions-card"
          className="w-full max-w-4xl bg-white rounded-[48px] shadow-2xl shadow-blue-900/5 border border-slate-100 overflow-hidden instructions-enter"
        >
          <div className="bg-gradient-to-br from-zinc-900 to-slate-800 p-12 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -mr-32 -mt-32" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/20 rounded-full text-[10px] font-black uppercase tracking-widest mb-6 border border-white/10">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                Secure Examination Environment
              </div>
              <h1 className="text-4xl font-black mb-4 tracking-tight leading-tight">Assessment Instructions</h1>
              <p className="text-slate-300 text-lg font-medium max-w-xl">
                Please review the following guidelines carefully. Your session will be monitored for integrity and quality assurance.
              </p>
            </div>
          </div>

          <div className="p-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              <InstructionItem
                icon="🛡️"
                title="Integrity Mode"
                desc={exam.enableAntiCheating ? "Anti-Cheating ENABLED: Fullscreen is mandatory. Tab switching and text selection are strictly prohibited and will cause automatic exam submission." : "The exam runs in mandatory full-screen. Exiting or switching tabs will be logged as a violation."}
              />
              <InstructionItem
                icon="⏱️"
                title="Strict Timing"
                desc={`You have ${exam.duration} minutes. The system will automatically submit your work when time expires.`}
              />
              <InstructionItem
                icon="💾"
                title="Auto-Save"
                desc="Your progress is saved locally in real-time. You can resume instantly if your browser crashes."
              />
              <InstructionItem
                icon="🎯"
                title="Marking Scheme"
                desc={`Total ${exam.totalMarks} marks. Each question carries a specific weightage shown on the screen.`}
              />
              <InstructionItem
                icon="🎨"
                title="Navigation"
                desc="Use the question palette on the right to jump between questions or mark them for review."
              />
              <InstructionItem
                icon="🚫"
                title="No Retakes"
                desc="Once submitted, you cannot re-enter the exam. Ensure all answers are final before clicking submit."
              />
            </div>

            <div className="bg-blue-50 border border-blue-100 rounded-3xl p-6 mb-12 flex items-start gap-4">
              <div className="text-2xl mt-1">💡</div>
              <div>
                <h4 className="font-bold text-blue-900 mb-1 text-sm">Pro Tip</h4>
                <p className="text-blue-700 text-xs leading-relaxed font-medium">
                  Use the "Mark for Review" feature for difficult questions. You can quickly revisit them using the violet-colored markers in the question palette.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={() => router.push("/dashboard/exams")}
                className="flex-1 py-4 px-8 rounded-2xl border-2 border-slate-100 text-slate-500 font-bold hover:bg-slate-50 transition-all active:scale-95"
              >
                Return to Dashboard
              </button>
              <button
                onClick={startExamWithFullscreen}
                className="flex-[2] py-4 px-8 rounded-2xl bg-blue-600 text-white font-black text-lg hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/25 active:scale-95 hover:scale-[1.02]"
              >
                I Understand, Start Exam
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const formatTime = (seconds: number | null) => {
    if (seconds === null) return "--:--";
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const totalCount = exam?.questions?.length || 0;
  const answeredCount = answers.length;
  const reviewCount = reviewIndices.length;
  const isWarning = timeLeft !== null && timeLeft < 300;
  const remainingAttempts = Math.max(0, MAX_VIOLATIONS - warningsCount);

  return (
    <div className={`min-h-screen bg-white font-sans ${exam?.enableAntiCheating && phase === "exam" ? "select-none" : ""}`}>
      {/* Warning Overlay Modal */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[99999] bg-zinc-950/90 backdrop-blur-xl flex items-center justify-center p-6 text-center animate-in fade-in duration-300">
          <div className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-2xl border border-rose-100">
            <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner">
              <span className="text-3xl">⚠️</span>
            </div>
            <h2 className="text-2xl font-black text-zinc-900 mb-4">Anti-Cheating Warning</h2>
            <p className="text-zinc-600 mb-6 leading-relaxed font-medium text-sm">
              {warningMessage}
            </p>
            {remainingAttempts > 0 ? (
              <>
                <div className="mb-5 bg-red-50 text-red-700 border border-red-200 rounded-lg px-3 py-2 text-sm font-semibold">
                  {remainingAttempts === 1
                    ? "1 attempt remaining before automatic submission"
                    : `${remainingAttempts} attempts remaining before automatic submission`}
                </div>
                <button
                  onClick={() => {
                    setShowWarningModal(false);
                    isWarningModalOpenRef.current = false;
                    if (exam?.enableAntiCheating && !document.fullscreenElement) {
                      enterFullscreen();
                    }
                  }}
                  className="w-full py-3.5 bg-rose-600 text-white rounded-xl font-bold shadow-lg shadow-rose-500/25 hover:bg-rose-700 transition-all active:scale-95"
                >
                  Return to Fullscreen & Resume Exam
                </button>
              </>
            ) : (
              <div className="p-3 bg-zinc-100 text-zinc-500 font-bold text-xs rounded-xl">
                Submitting exam...
              </div>
            )}
          </div>
        </div>
      )}

      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-slate-200 shadow-sm">
        <div className="flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <Image src="/spruceLogo.png" alt="Spruce Logo" width={100} height={32} className="h-8 w-auto" />
            <div>
              <h1 className="font-bold text-slate-800 text-sm leading-tight">{exam.title}</h1>
              <p className="text-xs text-slate-400">{totalCount} Questions</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-slate-600">{answeredCount} Answered</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-violet-500" />
              <span className="text-xs font-semibold text-slate-600">{reviewCount} Review</span>
            </div>
            <div className="h-4 w-px bg-slate-200" />
            <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all duration-500" style={{ width: `${totalCount > 0 ? (answeredCount / totalCount) * 100 : 0}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-sm ${isWarning ? "bg-red-50 text-red-600 border border-red-200 animate-pulse" : "bg-slate-50 text-slate-700 border border-slate-200"}`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {formatTime(timeLeft)}
            </div>
            <button onClick={() => submitExam(false)} disabled={submitting} className="px-5 py-2 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-700 transition-all shadow-md disabled:opacity-60">{submitting ? "Submitting..." : "Submit Exam"}</button>
          </div>
        </div>
      </header>

      <div className="flex pt-[65px] min-h-screen">
        <main className="flex-1 overflow-y-auto px-6 py-8">
          <div className="max-w-2xl mx-auto">
            {exam?.questions?.map((q: any, qIndex: number) => {
              if (activeQuestion !== qIndex) return null;
              const questionId = q.id !== undefined && q.id !== null ? q.id : (q._id ? q._id : qIndex);
              const selectedOptionIndex = answerMap.get(String(questionId));
              const isReviewed = reviewSet.has(String(questionId));
              return (
                <div key={questionId} className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="p-8">
                    <div className="flex items-center justify-between mb-8">
                      <div className="flex items-center gap-4">
                        <span className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-lg shadow-lg shadow-blue-200">{qIndex + 1}</span>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Question {qIndex + 1} of {totalCount}</p>
                          <p className="text-xs font-bold text-blue-600 mt-0.5">{q.marks} Mark{q.marks > 1 ? 's' : ''}</p>
                        </div>
                      </div>
                      {isReviewed && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-violet-50 text-violet-600 rounded-full text-xs font-bold border border-violet-100">
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" /></svg> Marked for Review
                        </div>
                      )}
                    </div>
                    <div className="mb-10">
                      <h2 className="text-2xl font-bold text-slate-800 leading-tight mb-4">{q.text}</h2>
                      {q.image && <div className="mt-4 rounded-2xl overflow-hidden border border-slate-100"><Image src={q.image} alt="Question" width={600} height={300} className="w-full object-contain bg-slate-50" /></div>}
                    </div>
                    <div className="space-y-4">
                      {q.options.map((option: string, oIndex: number) => {
                        const isSelected = selectedOptionIndex === oIndex;
                        return (
                          <button key={oIndex} onClick={() => handleOptionSelect(questionId, oIndex)} className={`w-full group flex items-center justify-between p-5 rounded-2xl border-2 transition-all duration-300 ${isSelected ? "border-blue-600 bg-blue-50 shadow-md" : "border-slate-100 hover:border-blue-200 hover:bg-slate-50"}`}>
                            <div className="flex items-center gap-4">
                              <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black transition-colors ${isSelected ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600"}`}>{String.fromCharCode(65 + oIndex)}</span>
                              <span className={`font-bold transition-colors ${isSelected ? "text-blue-900" : "text-slate-600"}`}>{option}</span>
                            </div>
                            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "border-blue-600 bg-blue-600" : "border-slate-200"}`}>{isSelected && <div className="w-2 h-2 rounded-full bg-white animate-in zoom-in-50" />}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="px-8 py-6 bg-slate-50 flex items-center justify-between">
                    <button onClick={() => toggleReview(questionId)} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${isReviewed ? "bg-violet-600 text-white shadow-lg shadow-violet-200" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"}`}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>{isReviewed ? "Unmark Review" : "Mark for Review"}</button>
                    <div className="flex gap-3">
                      <button onClick={() => setActiveQuestion(prev => Math.max(0, prev - 1))} disabled={activeQuestion === 0} className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all disabled:opacity-30"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                      <button onClick={() => setActiveQuestion(prev => Math.min(totalCount - 1, prev + 1))} disabled={activeQuestion === totalCount - 1} className="flex items-center gap-2 px-8 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-blue-600 transition-all shadow-lg shadow-slate-200 disabled:opacity-30">Next Question <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
        <aside className="w-80 bg-slate-50 border-l border-slate-200 p-6 overflow-y-auto hidden lg:block">
          <div className="mb-8">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Question Palette</h3>
            <div className="grid grid-cols-4 gap-2.5">
              {exam?.questions?.map((q: any, idx: number) => {
                const questionId = q.id !== undefined && q.id !== null ? q.id : (q._id ? q._id : idx);
                const isAnswered = answerMap.has(String(questionId));
                const isReviewed = reviewSet.has(String(questionId));
                const isActive = activeQuestion === idx;
                let bgColor = "bg-white text-slate-400 border-slate-100 hover:border-blue-400 hover:text-blue-600";
                if (isActive) bgColor = "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200 ring-2 ring-blue-100 ring-offset-2";
                else if (isReviewed) bgColor = "bg-violet-600 text-white border-violet-600 shadow-md";
                else if (isAnswered) bgColor = "bg-emerald-500 text-white border-emerald-500 shadow-md";
                return (
                  <button key={idx} onClick={() => setActiveQuestion(idx)} className={`w-full aspect-square rounded-xl flex items-center justify-center font-black text-xs border-2 transition-all duration-300 ${bgColor}`}>{idx + 1}</button>
                );
              })}
            </div>
          </div>
          <div className="space-y-4 pt-8 border-t border-slate-200">
            <div className="flex items-center gap-3"><div className="w-4 h-4 rounded-md bg-emerald-500 shadow-sm" /><span className="text-xs font-bold text-slate-600">Answered</span></div>
            <div className="flex items-center gap-3"><div className="w-4 h-4 rounded-md bg-violet-600 shadow-sm" /><span className="text-xs font-bold text-slate-600">Marked for Review</span></div>
            <div className="flex items-center gap-3"><div className="w-4 h-4 rounded-md bg-white border-2 border-slate-100 shadow-sm" /><span className="text-xs font-bold text-slate-600">Not Answered</span></div>
          </div>
        </aside>
      </div>

      {/* Post-Submission Completion Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-white rounded-[32px] p-8 sm:p-10 text-center shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-300 relative overflow-hidden">
            {/* Top decorative gradient line */}
            <div className="absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500" />
            
            <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-inner text-4xl">
              🎉
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-2">
              Exam Submitted Successfully!
            </h2>
            <p className="text-slate-500 text-sm font-medium mb-6">
              Your responses have been securely recorded.
            </p>

            {/* Score & Status Summary Card (only when showResult is enabled) */}
            {result?.showResult ? (
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 mb-6 text-left">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Exam</span>
                  <span className="text-xs font-bold text-slate-700 truncate max-w-[200px]">{exam?.title}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Your Score</p>
                    <p className="text-2xl font-black text-slate-900 mt-0.5">
                      {result?.score} <span className="text-xs font-bold text-slate-400">/ {result?.totalMarks}</span>
                    </p>
                  </div>
                  <div>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                      result?.isPassed ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                    }`}>
                      {result?.isPassed ? "PASSED" : "FAILED"}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 mb-6 text-left">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Exam</span>
                  <span className="text-xs font-bold text-slate-700 truncate max-w-[200px]">{exam?.title}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                  <span className="text-xs font-bold text-slate-500">Status</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-slate-200 text-slate-700">
                    <span>✓</span> Submitted
                  </span>
                </div>
              </div>
            )}

            {/* Visibility Notice */}
            {result?.showResult ? (
              <div className="mb-6 p-3.5 bg-blue-50 border border-blue-100 rounded-xl text-left flex items-start gap-3">
                <span className="text-lg">💡</span>
                <p className="text-xs font-medium text-blue-900 leading-relaxed">
                  The instructor has enabled detailed results. You can view each question, your answer, and the correct option now.
                </p>
              </div>
            ) : (
              <div className="mb-6 p-3.5 bg-amber-50 border border-amber-100 rounded-xl text-left flex items-start gap-3">
                <span className="text-lg">🔒</span>
                <p className="text-xs font-medium text-amber-900 leading-relaxed">
                  Detailed question breakdown and answer keys will become visible once published by your instructor.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col gap-3">
              {result?.showResult && (
                <button
                  onClick={() => router.push(`/dashboard/my-results/${id}`)}
                  className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl font-black text-sm hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/25 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <span>View Detailed Result</span>
                  <span>→</span>
                </button>
              )}
              <button
                onClick={() => router.push("/dashboard/my-results")}
                className="w-full py-3.5 px-6 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all shadow-md"
              >
                Go to My Results
              </button>
              <button
                onClick={() => router.push("/dashboard/exams")}
                className="w-full py-3 px-6 bg-white text-slate-600 border border-slate-200 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all"
              >
                Back to Available Exams
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}