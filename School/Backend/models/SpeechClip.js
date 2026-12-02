import mongoose from "mongoose";

// Elena's voice for lines that are the same for everyone (questions, "Got it."), voiced once and shared.
// The key covers the voice, model and style too, so changing any of them voices the lines afresh.
const speechClipSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    audio: { type: Buffer, required: true }, // WAV
  },
  { timestamps: true }
);

export default mongoose.model("SpeechClip", speechClipSchema);
