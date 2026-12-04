// models/ExplainSession.js — One Doubt Explainer talk between a student and Elena
import mongoose from "mongoose";

const turnSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["student", "tutor"], required: true },
    text: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const explainSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    topic: { type: String, maxlength: 500 },
    schoolClass: String,
    status: { type: String, enum: ["active", "done"], default: "active" },
    turns: [turnSchema],
    // the latest whiteboard; each new one replaces the old
    board: { title: String, lines: [String] },
    // set when Elena, about to finish, was made to ask one check question first
    checkAsked: { type: Boolean, default: false },
    endedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model("ExplainSession", explainSessionSchema);
