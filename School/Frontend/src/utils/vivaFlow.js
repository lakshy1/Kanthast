// The conversation: Elena asks, listens, answers back and moves on. No browser APIs here; the page hands in
// how to speak, listen and mark, so the whole exchange can be checked on its own.

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * `say(lines)` speaks and resolves when finished or interrupted. `listen()` resolves with what the student
 * did: { text, audio?, mode }, { silent: true }, { command: "repeat" | "skip" }, or null when cancelled.
 * `submit(index, heard, attempt)` marks it. `ui` shows what is happening; `ui.hold(why)` resolves when the
 * student says they are ready again. Resolves "done" or "stopped".
 */
/**
 * Waits for Elena's answer. A short "let me think" covers a slow one; a quick one is answered straight away.
 * Her reply is voiced while she finishes the filler, instead of after it.
 */
async function reply({ marking, say, prepare, alive, filler, fillerLine }) {
  const early = await Promise.race([marking.then(() => true, () => true), wait(filler).then(() => false)]);
  const filling = !early && alive() ? say([fillerLine]) : null;
  const result = await marking;
  if (result.say) prepare?.(result.say);
  await filling;
  return result;
}

export async function runViva({ script, count, say, listen, submit, prepare, ui, alive, filler = 300 }) {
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
    // asked again, the question comes without its "First question." or "Next question."
    const again = ask.length > 1 ? ask.slice(1) : ask;
    ui.question(index);
    await speak(ask, "question");
    let silences = 0;
    let retries = 0;
    while (alive()) {
      ui.phase("listening_answer");
      let heard = await listen();
      if (!alive() || !heard) return "stopped";
      if (heard.command === "repeat") { ui.phase("elena_speaking"); await say(again); continue; }
      if (heard.command === "skip") heard = { text: "I don't know", mode: "text" };
      if (heard.silent) {
        silences += 1;
        if (silences === 1) await speak([script.nudge]);
        else { silences = 0; await ui.hold("quiet"); }
        continue;
      }

      ui.phase("evaluating");
      let result;
      try {
        result = await reply({ marking: submit(index, heard, retries), say, prepare, alive, filler, fillerLine: script.fillers[(index + retries) % script.fillers.length] });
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
      if (result.intent === "repeat") { await speak(result.say); ui.phase("elena_speaking"); await say(again); continue; }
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

/**
 * The Doubt Explainer: Elena opens with the reply the server already wrote for the student's topic, then they
 * talk until she has checked they understand (or 20 turns). Same contract as runViva; `ui.show` gets each reply's
 * board and suggestions. "Skip" asks her to explain another way.
 */
export async function runExplain({ script, say, listen, submit, prepare, ui, alive, filler = 300 }) {
  const text = (lines) => lines.map((l) => l.text).join(" ");
  const speak = async (lines, kind = "feedback") => {
    ui.elena(text(lines), kind);
    ui.phase("elena_speaking");
    await say(lines);
  };
  let last = script.opening;
  let board = script.board || null; // a reply without a board leaves the last one up
  ui.show({ board, chips: script.chips || [] });
  await speak(last, "greeting");
  let turn = 0;
  let silences = 0;
  let retries = 0;
  while (alive()) {
    ui.phase("listening_answer");
    let heard = await listen();
    if (!alive() || !heard) return "stopped";
    if (heard.command === "repeat") { ui.phase("elena_speaking"); await say(last); continue; }
    if (heard.command === "skip") heard = { text: "Can you explain that another way?", mode: "text" };
    if (heard.silent) {
      silences += 1;
      if (silences === 1) await speak([script.nudge], "system");
      else { silences = 0; await ui.hold("quiet"); }
      continue;
    }
    silences = 0;
    ui.phase("evaluating");
    let result;
    try {
      result = await reply({ marking: submit(turn, heard, retries), say, prepare, alive, filler, fillerLine: script.fillers[turn % script.fillers.length] });
    } catch (error) {
      if (!alive()) return "stopped";
      retries += 1;
      // not heard, or Elena lost her thread: she says so and listens again, rather than pausing the talk
      if (error.code === "voice_unclear" && retries < 3) await speak([script.missed], "system");
      else if (error.code === "explain_busy" && retries < 3) await speak([script.busy || script.missed], "system");
      else await ui.hold(error.message || "That did not send.");
      continue;
    }
    if (!alive()) return "stopped";
    retries = 0;
    if (result.intent === "unclear") { await speak(result.say, "system"); continue; }
    turn += 1;
    ui.student(result.transcript || heard.text);
    board = result.board || board;
    ui.show({ board, chips: result.chips || [] });
    last = result.say;
    await speak(result.say);
    if (result.done) return "done";
  }
  return "stopped";
}
