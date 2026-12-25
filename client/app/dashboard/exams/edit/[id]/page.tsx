"use client";

import { useState, useEffect, use } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import { exportExamToPdf } from "@/lib/exportExamPdf";

interface Question {
  text: string;
  options: string[];
  correctOptionIndex: number;
  correctAnswerIndex?: number;
  marks: number;
  image?: string;
}

export default function EditExam({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);

  // Exam States
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState<number>(60);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [passingScore, setPassingScore] = useState<number>(40);
  const [totalMarks, setTotalMarks] = useState<number>(100);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [eventId, setEventId] = useState<string | null>(null);
  const [selectedBatches, setSelectedBatches] = useState<string[]>([]);
  const [allowedStudents, setAllowedStudents] = useState<string[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isPublic, setIsPublic] = useState(false);
  const [enableAntiCheating, setEnableAntiCheating] = useState(false);
  const [isMock, setIsMock] = useState(false);
  const [isInterviewPrep, setIsInterviewPrep] = useState(false);
  const [questionsPerStudent, setQuestionsPerStudent] = useState<number>(0);
  const [showResult, setShowResult] = useState(false);
  const [allowQuestionPaperPdf, setAllowQuestionPaperPdf] = useState(false);

  // Data States
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const userRes = await axios.get(`${API_URL}/api/auth/me`, { withCredentials: true });
        if (!userRes.data.success || (userRes.data.user.role !== "admin" && userRes.data.user.role !== "trainer")) {
          router.push("/dashboard");
          return;
        }
        setUser(userRes.data.user);

        // Fetch Exam Data
        const examRes = await axios.get(`${API_URL}/api/exam/admin/${id}`, { withCredentials: true });
        if (examRes.data.success) {
          const e = examRes.data.exam;
          setTitle(e.title);
          setDescription(e.description || "");
          setDuration(e.duration);
          // Format Date for datetime-local
          if (e.startTime) {
            const date = new Date(e.startTime);
            if (!isNaN(date.getTime())) {
              // Convert UTC to local YYYY-MM-DDTHH:mm
              const offset = date.getTimezoneOffset() * 60000;
              const localISOTime = (new Date(date.getTime() - offset)).toISOString().slice(0, 16);
              setStartTime(localISOTime);
            }
          }
          if (e.endTime && !(e.is_mock || e.isMockExam)) {
            const endD = new Date(e.endTime);
            if (!isNaN(endD.getTime())) {
              const offset = endD.getTimezoneOffset() * 60000;
              const localEnd = (new Date(endD.getTime() - offset)).toISOString().slice(0, 16);
              setEndTime(localEnd);
            }
          }
          setPassingScore(e.passingScore);
          setTotalMarks(e.totalMarks);
          setSelectedCourse(e.courseId || "");
          setEventId(e.eventId || null);
          setSelectedBatches(e.batchIds || []);
          setAllowedStudents(e.allowedStudents || []);
          setQuestions(e.questions);
          setIsPublic(!!e.isPublic);
          setEnableAntiCheating(!!e.enableAntiCheating);
          setIsMock(!!(e.is_mock || e.isMockExam));
          setIsInterviewPrep(!!e.isInterviewPrep);
          setQuestionsPerStudent(e.questionsPerStudent || 0);
          setShowResult(!!e.showResult);
          setAllowQuestionPaperPdf(Boolean(e.allowQuestionPaperPdf));
        }

        // Fetch Courses
        const coursesRes = await axios.get(`${API_URL}/api/exam/courses`, { withCredentials: true });
        if (coursesRes.data.success) setCourses(coursesRes.data.courses);

      } catch (err) {
        console.error(err);
        router.push("/dashboard/manage-exams");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id, router]);

  useEffect(() => {
    const fetchBatches = async () => {
      if (!selectedCourse) {
        setBatches([]);
        return;
      }
      try {
        const res = await axios.get(`${API_URL}/api/exam/batches/${selectedCourse}`, { withCredentials: true });
        if (res.data.success) {
          setBatches(res.data.batches);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchBatches();
  }, [selectedCourse]);

  useEffect(() => {
    if (!selectedBatches.length) {
      setAllStudents([]);
      return;
    }
    const studentsList: any[] = [];
    selectedBatches.forEach(bId => {
      const batch = batches.find(b => b._id === bId);
      if (batch && batch.students) {
        batch.students.forEach((s: any) => {
          if (!studentsList.find(existing => existing._id === s._id)) {
            studentsList.push(s);
          }
        });
      }
    });
    setAllStudents(studentsList);
  }, [selectedBatches, batches]);

  // Dynamically calculate total marks and passing score (40%)
  useEffect(() => {
    const total = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    setTotalMarks(total);
  }, [questions]);

  const toggleBatch = (batchId: string) => {
    setSelectedBatches(prev =>
      prev.includes(batchId) ? prev.filter(id => id !== batchId) : [...prev, batchId]
    );
  };

  const toggleStudent = (studentId: string) => {
    setAllowedStudents(prev =>
      prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]
    );
  };

  const addQuestion = () => {
    setQuestions([...questions, { text: "", options: ["", "", "", ""], correctOptionIndex: 0, marks: 1, image: "" }]);
  };

  const removeQuestion = (index: number) => {
    if (questions.length === 1) return;
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleQuestionChange = (index: number, field: keyof Question, value: any, optionIndex?: number) => {
    const updated = [...questions];
    if (field === "options" && typeof optionIndex === "number") {
      updated[index].options[optionIndex] = value;
    } else if (field === "marks") {
      updated[index].marks = value;
    } else if (field === "image") {
      updated[index].image = value;
    } else if (field === "text") {
      updated[index].text = value;
    } else if (field === "correctOptionIndex") {
      updated[index].correctOptionIndex = value;
    }
    setQuestions(updated);
  };

  const handleImageUpload = async (qIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("image", file);

    try {
      const res = await axios.post(`${API_URL}/api/exam/admin/upload-image`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" }
      });

      if (res.data.success) {
        handleQuestionChange(qIndex, "image", res.data.imageUrl);
      }
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to upload image");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    if (!title) {
      alert("Please fill in the exam title.");
      setSaving(false);
      return;
    }

    if (!isMock && !startTime) {
      alert("Please provide an exam start time.");
      setSaving(false);
      return;
    }

    if (!isMock && !endTime) {
      alert("Please provide an exam end date and time.");
      setSaving(false);
      return;
    }

    const startObj = startTime ? new Date(startTime) : new Date();
    const endObj = endTime ? new Date(endTime) : null;

    if (!isMock && endObj && endObj <= startObj) {
      alert("End date & time must be after start date & time.");
      setSaving(false);
      return;
    }

    const computedDuration = endObj && endObj > startObj
      ? Math.max(1, Math.round((endObj.getTime() - startObj.getTime()) / 60000))
      : duration;

    if (!isMock && !isPublic && !eventId && (!selectedCourse || selectedBatches.length === 0)) {
      alert("Please fill all basic details, select at least one batch, and provide a start time.");
      setSaving(false);
      return;
    }

    try {
      const res = await axios.put(`${API_URL}/api/exam/admin/${id}`, {
        title,
        description,
        duration: computedDuration,
        eventId: eventId || null,
        courseId: eventId ? null : (selectedCourse || null),
        batchIds: isMock || isPublic || eventId ? [] : selectedBatches,
        allowedStudents: isMock || isPublic || eventId ? [] : allowedStudents,
        passingScore,
        totalMarks,
        questions,
        startTime: startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
        endTime: endObj ? endObj.toISOString() : undefined,
        isPublic: isMock ? true : isPublic,
        isMockExam: isMock,
        is_mock: isMock,
        isInterviewPrep: isMock ? isInterviewPrep : false,
        questionsPerStudent: isMock ? questionsPerStudent : 0,
        enableAntiCheating,
        showResult,
        allowQuestionPaperPdf
      }, { withCredentials: true });

      if (res.data.success) {
        alert("Exam updated successfully!");
        router.push("/dashboard/manage-exams");
      }
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to update exam");
    } finally {
      setSaving(false);
    }
  };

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

        <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-8 max-w-5xl mx-auto w-full pb-20">
          <header className="mb-10">
            <div className="flex items-center gap-4 mb-4">
              <button onClick={() => router.back()} className="w-10 h-10 rounded-full bg-white  border border-zinc-200  flex items-center justify-center text-zinc-600  hover:bg-zinc-50 transition-colors">←</button>
              <h1 className="text-3xl font-extrabold text-zinc-900 ">Edit Exam</h1>
            </div>
            <p className="text-zinc-500 ">Modify the assessment details and questions below.</p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Step 1: Target Audience */}
            {/* Step 1: Target Audience & Classification */}
            <div className="bg-white rounded-3xl p-8 shadow-sm border border-zinc-100">
              <h2 className="text-xl font-bold mb-6 text-zinc-900">1. Target Audience & Classification</h2>

              {/* Assessment Mode Toggle: Actual Exam vs Mock Test */}
              <div className="mb-6 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80">
                <label className="block text-xs font-black uppercase tracking-wider text-zinc-500 mb-3">
                  Exam Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setIsMock(false)}
                    className={`p-4 rounded-xl border text-left transition-all ${!isMock
                      ? "bg-blue-50/80 border-blue-500 ring-2 ring-blue-500/20 text-blue-950 font-bold"
                      : "bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300"
                      }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">🎯</span>
                      <span className="font-extrabold text-sm">Actual Exam</span>
                    </div>
                    <p className="text-xs text-zinc-500 font-normal">
                      Standard assessment assigned to batches. Visible in students' Available Exams tab.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMock(true);
                      setSelectedBatches([]);
                      setAllowedStudents([]);
                    }}
                    className={`p-4 rounded-xl border text-left transition-all ${isMock
                      ? "bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 text-purple-950 font-bold"
                      : "bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300"
                      }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">🧪</span>
                      <span className="font-extrabold text-sm">Mock Exam (is_mock: true)</span>
                    </div>
                    <p className="text-xs text-zinc-500 font-normal">
                      Practice test with status <span className="font-mono text-purple-700 font-semibold">is_mock</span>. Excluded from Available Exams tab.
                    </p>
                  </button>
                </div>
              </div>

              {isMock ? (
                <div className="space-y-6 mb-6">
                  <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-2xl flex items-start gap-3">
                    <span className="text-xl">ℹ️</span>
                    <div>
                      <p className="text-sm font-bold text-purple-900">Mock Assessment Mode Active (is_mock)</p>
                      <p className="text-xs text-purple-700 mt-1 leading-relaxed">
                        This exam will <strong>NOT</strong> appear in students' Available Exams list. Accessed directly via course mock links and SSO practice sessions.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Associate with Course <span className="text-zinc-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={selectedCourse}
                      onChange={e => setSelectedCourse(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-purple-500 outline-none"
                    >
                      <option value="">General / All Courses</option>
                      {courses.map(course => (
                        <option key={course._id} value={course._id}>{course.title}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50">
                      <label className="block text-xs font-bold text-zinc-800 mb-1">
                        Questions Sampled Per Student
                      </label>
                      <p className="text-[11px] text-zinc-500 mb-2">
                        Randomly samples this many questions from the pool per student (0 = deliver all questions).
                      </p>
                      <input
                        type="number"
                        min="0"
                        value={questionsPerStudent}
                        onChange={e => setQuestionsPerStudent(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-zinc-900 font-mono text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                        placeholder="0"
                      />
                    </div>

                    <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 flex items-start gap-3">
                      <input
                        type="checkbox"
                        id="interviewPrepCheckEdit"
                        checked={isInterviewPrep}
                        onChange={e => setIsInterviewPrep(e.target.checked)}
                        className="w-5 h-5 mt-0.5 text-purple-600 rounded focus:ring-purple-500"
                      />
                      <label htmlFor="interviewPrepCheckEdit" className="cursor-pointer">
                        <span className="block text-xs font-bold text-zinc-800">Flag as Interview Preparation</span>
                        <span className="block text-[11px] text-zinc-500 mt-0.5">
                          Marks this mock test specifically for the Interview Preparation tab on the main platform.
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Public Test Toggle */}
                  <div className="mb-6 p-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-zinc-900">Make this a Public Test</p>
                      <p className="text-xs text-zinc-500 mt-1 max-w-sm">
                        Public tests are visible to <span className="font-semibold text-blue-600">all logged-in users</span> in the Available Exams tab.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPublic(prev => !prev)}
                      className={`relative flex-shrink-0 w-12 h-6 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${isPublic ? 'bg-blue-600' : 'bg-zinc-300'
                        }`}
                      aria-pressed={isPublic}
                      aria-label="Toggle public test"
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-300 ${isPublic ? 'translate-x-6' : 'translate-x-0'
                          }`}
                      />
                    </button>
                  </div>
                </>
              )}

              {eventId && !isMock && (
                <div className="mb-6 p-4 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-start gap-3">
                  <svg className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="text-sm font-bold text-amber-900">Event-Gated Exam Linked</p>
                    <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                      This exam is linked to a platform event. Its event association will be preserved when saving. Course, batch, and student roster selections are not needed.
                    </p>
                  </div>
                </div>
              )}

              {!isMock && !isPublic && !eventId && (
                <>
                  <div className="mb-8">
                    <label className="block text-sm font-medium text-zinc-700  mb-2">Select Course</label>
                    <select
                      value={selectedCourse}
                      onChange={e => setSelectedCourse(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-zinc-50  text-zinc-900  focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="">Choose a course...</option>
                      {courses.map(course => (
                        <option key={course._id} value={course._id}>{course.title}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-8">
                    <label className="block text-sm font-medium text-zinc-700  mb-4">Select Batches</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {batches.map(batch => (
                        <label key={batch._id} className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${selectedBatches.includes(batch._id) ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 ' : 'bg-zinc-50 border-zinc-100   opacity-60 hover:opacity-100'}`}>
                          <input
                            type="checkbox"
                            checked={selectedBatches.includes(batch._id)}
                            onChange={() => toggleBatch(batch._id)}
                            className="w-5 h-5 text-blue-600 rounded-lg focus:ring-blue-500"
                          />
                          <span className={`font-bold text-sm ${selectedBatches.includes(batch._id) ? 'text-blue-700 ' : 'text-zinc-700 '}`}>{batch.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {allStudents.length > 0 && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="flex justify-between items-center mb-4">
                        <label className="text-sm font-medium text-zinc-700 ">Select Students ({allowedStudents.length}/{allStudents.length})</label>
                        <button
                          type="button"
                          onClick={() => setAllowedStudents(allowedStudents.length === allStudents.length ? [] : allStudents.map(s => s._id))}
                          className="text-sm text-blue-600  font-semibold hover:underline"
                        >
                          {allowedStudents.length === allStudents.length ? "Deselect All" : "Select All"}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto p-2 bg-zinc-50  rounded-xl border border-zinc-200 ">
                        {allStudents.map(student => (
                          <label key={student._id} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${allowedStudents.includes(student._id) ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 ' : 'bg-white border-zinc-200   opacity-60 hover:opacity-100'}`}>
                            <input
                              type="checkbox"
                              checked={allowedStudents.includes(student._id)}
                              onChange={() => toggleStudent(student._id)}
                              className="w-4 h-4 mt-1 text-blue-600 rounded focus:ring-blue-500"
                            />
                            <div className="overflow-hidden">
                              <p className="text-sm font-bold text-zinc-900  truncate">{student.name}</p>
                              <p className="text-xs text-zinc-500  truncate">{student.email}</p>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Step 2: Exam Details */}
            <div className="bg-white  rounded-3xl p-8 shadow-sm border border-zinc-100 ">
              <h2 className="text-xl font-bold mb-6 text-zinc-900 ">2. Exam Details</h2>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-zinc-700  mb-2">Exam Title</label>
                  <input
                    type="text"
                    value={title || ""}
                    onChange={e => setTitle(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-zinc-50  text-zinc-900  focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. Midterm Assessment"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700  mb-2">Description (Optional)</label>
                  <textarea
                    value={description || ""}
                    onChange={e => setDescription(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-zinc-50  text-zinc-900  focus:ring-2 focus:ring-blue-500 outline-none h-24 resize-none"
                    placeholder="Instructions for students..."
                  />
                </div>

                {/* Anti-Cheating Toggle */}
                <div className="p-4 rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/60 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🛡️</span>
                      <p className="text-sm font-bold text-zinc-900">Enable Anti-Cheating Mode</p>
                    </div>
                    <p className="text-xs text-zinc-600 mt-1 max-w-md leading-relaxed">
                      Enforces mandatory fullscreen, disables text selection & right-click, and detects tab switching with automatic submission on violations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEnableAntiCheating(prev => !prev)}
                    className={`relative flex-shrink-0 w-12 h-6 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 ${enableAntiCheating ? 'bg-amber-600' : 'bg-zinc-300'
                      }`}
                    aria-pressed={enableAntiCheating}
                    aria-label="Toggle anti-cheating mode"
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-300 ${enableAntiCheating ? 'translate-x-6' : 'translate-x-0'
                        }`}
                    />
                  </button>
                </div>

                {/* Show Result to Students Toggle */}
                <div className="p-4 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/60 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">📊</span>
                      <p className="text-sm font-bold text-zinc-900">Show Results to Students</p>
                    </div>
                    <p className="text-xs text-zinc-600 mt-1 max-w-md leading-relaxed">
                      When enabled, students can view their score, correct answers, and question-by-question response breakdown after submitting the exam.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowResult(prev => !prev)}
                    className={`relative flex-shrink-0 w-12 h-6 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${showResult ? 'bg-emerald-600' : 'bg-zinc-300'
                      }`}
                    aria-pressed={showResult}
                    aria-label="Toggle show result to students"
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-300 ${showResult ? 'translate-x-6' : 'translate-x-0'
                        }`}
                    />
                  </button>
                </div>

                {/* Allow Question Paper PDF Download Toggle */}
                <div className="p-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <svg className="w-5 h-5 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-sm font-bold text-zinc-900">Allow Students to Download Question Paper PDF</p>
                    </div>
                    <p className="text-xs text-zinc-600 mt-1 max-w-md leading-relaxed">
                      When enabled, authorized students can download this exam&apos;s question paper as a PDF (without correct answers). Disabled by default.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowQuestionPaperPdf}
                    onClick={() => setAllowQuestionPaperPdf(prev => !prev)}
                    className={`relative flex-shrink-0 w-12 h-6 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${allowQuestionPaperPdf ? 'bg-blue-600' : 'bg-zinc-300'
                      }`}
                    aria-label="Allow Students to Download Question Paper PDF"
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-300 ${allowQuestionPaperPdf ? 'translate-x-6' : 'translate-x-0'
                        }`}
                    />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700  mb-2">
                      Start Date &amp; Time {!isMock && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type="datetime-local"
                      value={startTime || ""}
                      onChange={e => {
                        const val = e.target.value;
                        setStartTime(val);
                        if (val) {
                          const newDate = val.split("T")[0];
                          setEndTime(prev => {
                            const prevTime = prev?.split("T")[1];
                            return prevTime ? `${newDate}T${prevTime}` : val;
                          });
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-zinc-50  text-zinc-900  focus:ring-2 focus:ring-blue-500 outline-none"
                      required={!isMock}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700  mb-2">
                      End Date &amp; Time {!isMock && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type="datetime-local"
                      value={endTime || ""}
                      min={startTime || undefined}
                      onChange={e => setEndTime(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-zinc-50  text-zinc-900  focus:ring-2 focus:ring-blue-500 outline-none"
                      required={!isMock}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700  mb-2">Total Marks</label>
                    <input
                      type="number"
                      value={totalMarks || 0}
                      readOnly
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-zinc-100  text-zinc-500  focus:outline-none cursor-not-allowed font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-700  mb-2">
                      Passing Score {totalMarks > 0 && (
                        <span className="text-xs font-normal text-zinc-500">
                          ({passingScore}/{totalMarks} = {Math.round((passingScore / totalMarks) * 100)}%)
                        </span>
                      )}
                    </label>
                    <input
                      type="number"
                      value={passingScore || 0}
                      onChange={e => setPassingScore(Number(e.target.value))}
                      min={0}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200  bg-white  text-zinc-900  focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Questions */}
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-4">
                <h2 className="text-2xl font-extrabold text-zinc-900 ">3. Questions ({questions.length})</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => exportExamToPdf({ title, description, totalMarks, passingScore, questions })}
                    className="px-5 py-2.5 bg-emerald-50 text-emerald-700 rounded-xl font-bold border border-emerald-200 hover:bg-emerald-100 transition-all text-sm flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={addQuestion}
                    className="px-6 py-2.5 bg-zinc-900 dark:bg-zinc-50 text-white dark:text-zinc-900 rounded-xl font-bold hover:scale-105 transition-all text-sm shadow-xl shadow-zinc-200 dark:shadow-none"
                  >
                    + Add Question
                  </button>
                </div>
              </div>

              {questions.map((q, qIndex) => (
                <div key={qIndex} className="bg-white  rounded-3xl p-8 shadow-sm border border-zinc-100  group animate-in zoom-in-95 duration-300">
                  <div className="flex justify-between items-start mb-6">
                    <div className="flex items-center gap-4">
                      <span className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black">{qIndex + 1}</span>
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Marks:</label>
                        <input
                          type="number"
                          value={q.marks}
                          onChange={e => handleQuestionChange(qIndex, "marks", Number(e.target.value))}
                          className="w-16 px-2 py-1 bg-zinc-50  border border-zinc-200  rounded-lg text-sm font-bold text-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          min={1}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeQuestion(qIndex)}
                      className="text-zinc-300 hover:text-red-500 transition-colors p-2"
                      title="Remove Question"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>

                  <div className="mb-6">
                    <input
                      type="text"
                      value={q.text}
                      onChange={e => handleQuestionChange(qIndex, "text", e.target.value)}
                      placeholder="Enter question text here..."
                      className="w-full px-4 py-3 mb-4 rounded-xl border border-zinc-200  bg-white  text-zinc-900  focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />

                    {/* Question Image */}
                    <div className="mb-6">
                      <div className="flex items-center gap-4 mb-2">
                        <label className="text-sm font-medium text-zinc-700 ">Question Image (Optional)</label>
                        <label className="cursor-pointer text-xs font-bold text-blue-600  hover:underline">
                          {q.image ? "Change Image" : "Add Image"}
                          <input type="file" accept="image/*" onChange={(e) => handleImageUpload(qIndex, e)} className="hidden" />
                        </label>
                        {q.image && (
                          <button type="button" onClick={() => handleQuestionChange(qIndex, "image", "")} className="text-xs font-bold text-red-500 hover:underline">
                            Remove
                          </button>
                        )}
                      </div>
                      {q.image && (
                        <div className="relative w-full max-w-xs h-40 rounded-xl overflow-hidden border border-zinc-200  bg-zinc-100 ">
                          <img src={q.image} alt={`Question ${qIndex + 1}`} className="w-full h-full object-contain" />
                        </div>
                      )}
                    </div>
                    <div className="space-y-4">
                      {q.options.map((opt, oIndex) => {
                        const isCorrect = (
                          (q.correctOptionIndex !== undefined && Number(q.correctOptionIndex) === oIndex) ||
                          (q.correctAnswerIndex !== undefined && Number(q.correctAnswerIndex) === oIndex)
                        );

                        return (
                          <div key={oIndex} className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${isCorrect ? 'bg-emerald-50 border-emerald-200' : 'bg-zinc-50 border-transparent hover:bg-white hover:border-zinc-200'}`}>
                            <input
                              type="radio"
                              name={`correct-${qIndex}`}
                              checked={isCorrect}
                              onChange={() => handleQuestionChange(qIndex, "correctOptionIndex", oIndex)}
                              className="w-5 h-5 text-emerald-600 focus:ring-emerald-500 border-zinc-300"
                            />
                            <input
                              type="text"
                              value={opt || ""}
                              onChange={e => handleQuestionChange(qIndex, "options", e.target.value, oIndex)}
                              placeholder={`Option ${String.fromCharCode(65 + oIndex)}`}
                              className="flex-1 bg-transparent text-zinc-800 font-medium focus:outline-none"
                              required
                            />
                            {isCorrect && (
                              <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-white px-2 py-1 rounded-lg border border-emerald-100 shadow-sm">
                                Correct Answer
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="sticky bottom-4 z-40 bg-white/95 backdrop-blur border border-zinc-200 rounded-2xl p-4 shadow-xl flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push("/dashboard/manage-exams")}
                disabled={saving}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-zinc-200 bg-white text-zinc-700 font-bold text-sm hover:bg-zinc-50 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto px-8 py-3.5 bg-blue-600 text-white rounded-xl font-black text-sm hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/30 disabled:opacity-50 flex items-center justify-center gap-3"
              >
                {saving ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Updating Exam...
                  </>
                ) : "Save All Changes"}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}

