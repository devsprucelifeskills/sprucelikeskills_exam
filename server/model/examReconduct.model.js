import mongoose from "mongoose";
import { examConnection } from "../config/db.js";

const examReconductSchema = new mongoose.Schema(
    {
        examId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
        },
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
        },
        reconductedAt: {
            type: Date,
            default: Date.now,
            required: true,
        },
        startedAt: {
            type: Date,
            default: null,
        },
        expiresAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

examReconductSchema.index({ examId: 1, studentId: 1 }, { unique: true });

const ExamReconduct = examConnection.model("ExamReconduct", examReconductSchema);

export default ExamReconduct;
