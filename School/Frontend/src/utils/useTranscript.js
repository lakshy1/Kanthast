// Whether a voice session shows its conversation panel.
import { useState } from "react";

const KEY = "kanthastVivaTranscript";

/** Whether the conversation panel is open. Remembered; always open when typing is the only way to answer. */
export default function useTranscript(noMic) {
  const [open, setOpen] = useState(() => localStorage.getItem(KEY) === "1");
  const toggle = () => setOpen((was) => { localStorage.setItem(KEY, was ? "0" : "1"); return !was; });
  return [open || Boolean(noMic), toggle];
}
