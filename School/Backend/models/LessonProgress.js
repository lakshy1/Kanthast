import mongoose from "mongoose";

// Where a student is in each lecture, so progress follows the account across phones and browsers.
const lessonProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  videoId: { type: String, required: true, maxlength: 80 },
  seconds: { type: Number, default: 0, min: 0 },
  duration: { type: Number, default: 0, min: 0 },
  watched: { type: Boolean, default: false },
  // Title, subject and chapter, so "continue watching" can be rebuilt on another device.
  meta: { type: Map, of: String, default: {} },
  // The student's clock at the last change; the newest write wins.
  updatedAt: { type: Date, default: Date.now },
});
lessonProgressSchema.index({ user: 1, videoId: 1 }, { unique: true });

export default mongoose.model("LessonProgress", lessonProgressSchema);
