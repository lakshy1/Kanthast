// The conversation: Elena asks, listens, answers back and moves on. No browser APIs here; the page hands in
// how to speak, listen and mark, so the whole exchange can be checked on its own.

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * `say(lines)` speaks and resolves when finished or interrupted. `listen()` resolves with what the student
 * did: { text, audio?, mode }, { silent: true }, { command: "repeat" | "skip" }, or null when cancelled.
 * `submit(index, heard, attempt)` marks it. `ui` shows what is happening; `ui.hold(why)` resolves when the
 * student says they are ready again. Resolves "done" or "stopped".
 */
export async function runViva({ script, count, say, listen, submit, ui, alive, filler = 650 }) {
  const text = (lines) => lines.map((l) => l.text).join(" ");
  const speak = async (lines, kind = "system", score = null) => {
    ui.elena(text(lines), kind, score);
    ui.phase("elena_speaking");
    await say(lines);
  };
  let closing = null;

  await speak([script.greeting], "greeting");
  for (let index = 0; index < count && alive(); index += 1) {
    const ask = script.questions[index];
    ui.question(index);
    await speak(ask, "question");
    let silences = 0;
    let retries = 0;
    while (alive()) {
      ui.phase("listening_answer");
      let heard = await listen();
      if (!alive() || !heard) return "stopped";
      if (heard.command === "repeat") { ui.phase("elena_speaking"); await say(ask); continue; }
      if (heard.command === "skip") heard = { text: "I don't know", mode: "text" };
      if (heard.silent) {
        silences += 1;
        if (silences === 1) await speak([script.nudge]);
        else { silences = 0; await ui.hold("quiet"); }
        continue;
      }

      ui.phase("evaluating");
      const marking = submit(index, heard, retries);
      let result;
      try {
        // A short "let me think" covers a slow reply; a quick one is answered straight away.
        const early = await Promise.race([marking.then(() => true, () => true), wait(filler).then(() => false)]);
        if (!early && alive()) await say([script.fillers[(index + retries) % script.fillers.length]]);
        result = await marking;
      } catch (error) {
        if (!alive()) return "stopped";
        retries += 1;
        if (error.code === "voice_unclear" && retries < 3) await speak([script.missed]);
        else await ui.hold(error.message || "That did not send.");
        continue;
      }
      if (!alive()) return "stopped";
      ui.student(result.transcript || result.evaluation?.transcript || heard.text);

      if (result.intent === "stop") { await speak(result.say, "system"); return "stopped"; }
      if (result.intent === "repeat") { await speak(result.say); ui.phase("elena_speaking"); await say(ask); continue; }
      if (!result.evaluation) {
        // a hint, or not heard: stay on this question
        retries += 1;
        await speak(result.say);
        if (retries >= 5) await ui.hold("Take a moment, then answer or skip.");
        continue;
      }
      await speak(result.say, "feedback", result.evaluation.score);
      closing = result.closing || closing;
      break;
    }
  }
  if (!alive()) return "stopped";
  if (closing) {
    ui.phase("closing");
    ui.elena(text(closing), "system", null);
    await say(closing);
  }
  return "done";
}
