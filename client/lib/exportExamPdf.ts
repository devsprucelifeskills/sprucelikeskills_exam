import { jsPDF } from "jspdf";

export interface ExportQuestion {
    text: string;
    options: string[];
    correctOptionIndex?: number;
    correctAnswerIndex?: number;
    marks: number;
}

export function exportExamToPdf({
    title,
    description,
    totalMarks,
    passingScore,
    duration,
    questions,
    includeAnswers = true,
}: {
    title: string;
    description?: string;
    totalMarks: number;
    passingScore: number;
    duration?: number;
    questions: ExportQuestion[];
    includeAnswers?: boolean;
}) {
    const validQuestions = questions.filter((q) => q.text.trim());
    if (validQuestions.length === 0) {
        alert("Please add at least one question before exporting.");
        return;
    }

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let y = 18;

    const ensureSpace = (neededHeight: number) => {
        if (y + neededHeight > pageHeight - 16) {
            doc.addPage();
            y = 18;
        }
    };

    // Header Banner
    doc.setFillColor(4, 76, 148); // Spruce Dark Blue #044C94
    doc.rect(0, 0, pageWidth, 10, "F");

    if (!includeAnswers) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text("SPRUCE ACADEMIA  •  QUESTION PAPER", margin, y - 1);
        y += 5;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(20, 20, 20);
    const titleLines = doc.splitTextToSize(title.trim() || "Untitled Exam", contentWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 7 + 2;

    if (description?.trim()) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(90, 90, 90);
        const descLines = doc.splitTextToSize(description.trim(), contentWidth);
        doc.text(descLines, margin, y);
        y += descLines.length * 5 + 3;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(0, 120, 183); // Spruce Medium Blue #0078B7
    const metaParts = [
        `Questions: ${validQuestions.length}`,
        `Total Marks: ${totalMarks}`,
        `Passing Score: ${passingScore}`,
    ];
    if (duration && duration > 0) {
        metaParts.push(`Duration: ${duration} min`);
    }
    doc.text(metaParts.join("   |   "), margin, y);
    y += 5;

    doc.setDrawColor(225, 225, 230);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Questions Loop
    validQuestions.forEach((q, qIndex) => {
        const correctIdx =
            q.correctOptionIndex !== undefined
                ? Number(q.correctOptionIndex)
                : Number(q.correctAnswerIndex ?? -1);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        const qLines = doc.splitTextToSize(`Q${qIndex + 1}. ${q.text}`, contentWidth - 24);
        ensureSpace(qLines.length * 5.5 + 14);

        // Question Header + Marks
        doc.setTextColor(20, 20, 20);
        doc.text(qLines, margin, y);

        doc.setFontSize(9);
        doc.setTextColor(0, 120, 183);
        doc.text(`[${q.marks} Mark${q.marks > 1 ? "s" : ""}]`, pageWidth - margin, y, {
            align: "right",
        });
        y += qLines.length * 5.5 + 3;

        // Options (highlight correct answer only when includeAnswers is true)
        q.options.forEach((opt, oIndex) => {
            const isCorrect = includeAnswers && oIndex === correctIdx;
            const labelPrefix = `${String.fromCharCode(65 + oIndex)}. `;
            const optLines = doc.splitTextToSize(
                `${labelPrefix}${opt || "(Empty option)"}`,
                contentWidth - (isCorrect ? 42 : 16)
            );
            const boxHeight = Math.max(9, optLines.length * 5 + 4);

            ensureSpace(boxHeight + 2);

            if (isCorrect) {
                doc.setFillColor(235, 250, 235);
                doc.setDrawColor(0, 197, 162); // Spruce Green-Teal #00C5A2
            } else {
                doc.setFillColor(250, 250, 250);
                doc.setDrawColor(225, 225, 230);
            }
            doc.roundedRect(margin, y, contentWidth, boxHeight, 2, 2, "FD");

            // Radio Circle (filled when correct & answers included, hollow otherwise)
            const circleX = margin + 5;
            const circleY = y + boxHeight / 2;
            if (isCorrect) {
                doc.setDrawColor(0, 197, 162);
                doc.setFillColor(255, 255, 255);
                doc.circle(circleX, circleY, 2.3, "FD");
                doc.setFillColor(0, 197, 162);
                doc.circle(circleX, circleY, 1.3, "F");
            } else {
                doc.setDrawColor(180, 180, 188);
                doc.circle(circleX, circleY, 2.3, "D");
            }

            doc.setFont("helvetica", isCorrect ? "bold" : "normal");
            doc.setFontSize(10);
            doc.setTextColor(isCorrect ? 10 : 50, isCorrect ? 95 : 50, isCorrect ? 75 : 55);
            doc.text(optLines, margin + 10, y + 5.8);

            if (isCorrect) {
                doc.setFont("helvetica", "bold");
                doc.setFontSize(8);
                doc.setTextColor(0, 150, 120);
                doc.text("CORRECT ANSWER", pageWidth - margin - 3, y + 5.8, { align: "right" });
            }

            y += boxHeight + 2.5;
        });

        y += 5;
    });

    const safeName = (title.trim() || "Exam").replace(/[^a-zA-Z0-9]+/g, "_");
    doc.save(`${safeName}_${includeAnswers ? "Questions_Answers" : "Question_Paper"}.pdf`);
}