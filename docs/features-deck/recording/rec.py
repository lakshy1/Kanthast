"""Screen demos of the School app on the throwaway stack (web :5174, API :4111).
python3 -I rec.py <demo> [...]   -> raw/<demo>.webm ; muted, speech stubbed."""
import asyncio, os, re, shutil, subprocess, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); os.makedirs(RAW, exist_ok=True)
B = "http://localhost:5174/school"
W, H = 1600, 900

# visible cursor + click ripple, since recordings show no pointer
CURSOR = """
(() => {
  speechSynthesis && (speechSynthesis.speak = u => setTimeout(() => u.onend && u.onend(), 10));
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.style.cssText = 'position:fixed;z-index:2147483647;left:-40px;top:-40px;width:22px;height:22px;pointer-events:none;transition:transform .12s';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l15 9-6.5 1.5L9.5 19z" fill="#0b1220" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    addEventListener('mousemove', e => { c.style.left = e.clientX - 3 + 'px'; c.style.top = e.clientY - 2 + 'px'; }, true);
    addEventListener('mousedown', e => {
      const r = document.createElement('div');
      r.style.cssText = `position:fixed;z-index:2147483646;left:${e.clientX-18}px;top:${e.clientY-18}px;width:36px;height:36px;border-radius:50%;border:2px solid #1d4ed8;pointer-events:none;transition:all .45s ease-out;opacity:.9`;
      document.body.appendChild(r);
      requestAnimationFrame(() => { r.style.transform = 'scale(1.8)'; r.style.opacity = '0'; });
      setTimeout(() => r.remove(), 500);
    }, true);
  });
})();
"""

pos = [W / 2, H / 2]
import json, time

# Captures Elena's voice (every Web Audio buffer the page plays) and swaps the microphone for a
# stream the script feeds, so a spoken student answer reaches the app and both end up in the video.
AUDIO_HOOK = """
(() => {
  window.__clips = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    try { if (this.buffer && !this.__fake) window.__clips.push({ t: Date.now(), rate: this.buffer.sampleRate, data: new Float32Array(this.buffer.getChannelData(0)) }); } catch (e) {}
    return start.apply(this, a);
  };
  let mic = null;
  const ensure = () => { if (!mic) { const ctx = new AudioContext({ sampleRate: 48000 }); mic = { ctx, dest: ctx.createMediaStreamDestination() }; } return mic; };
  navigator.mediaDevices.getUserMedia = async () => { const m = ensure(); await m.ctx.resume(); return m.dest.stream; };
  window.__speak = async (b64) => {
    const m = ensure(); await m.ctx.resume();
    const buf = await m.ctx.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
    const s = m.ctx.createBufferSource(); s.__fake = true; s.buffer = buf; s.connect(m.dest); s.start();
    window.__spoke = Date.now(); return buf.duration;
  };
  // Elena falls back to the device voice when the server voice is unavailable: log each line and
  // hold it for a natural speaking time, so it can be voiced in post at the same moment.
  window.__lines = [];
  if (window.speechSynthesis) window.speechSynthesis.speak = (u) => {
    const ms = Math.max(1300, u.text.length * 66);
    window.__lines.push({ t: Date.now(), text: u.text, ms });
    setTimeout(() => u.onend && u.onend(), ms);
  };
  window.__export = () => window.__clips.map((c) => {
    const pcm = new Int16Array(c.data.length);
    for (let i = 0; i < c.data.length; i++) pcm[i] = Math.max(-1, Math.min(1, c.data[i])) * 32767;
    const bytes = new Uint8Array(pcm.buffer); let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return { t: c.t, rate: c.rate, pcm: btoa(bin) };
  });
})();
"""
WALL0 = [0.0]
T0 = [0.0]; CUTS = []


def dead_from():
    CUTS.append([time.monotonic() - T0[0], None])


def dead_to():
    CUTS[-1][1] = time.monotonic() - T0[0]


async def glide(pg, x, y, ms=700):
    steps = max(8, ms // 16)
    await pg.mouse.move(x, y, steps=steps)
    pos[:] = [x, y]


async def click(pg, loc, ms=700, pause=350):
    loc = loc.first if hasattr(loc, "first") else loc
    await loc.scroll_into_view_if_needed()
    b = await loc.bounding_box()
    await glide(pg, b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, ms)
    await pg.wait_for_timeout(pause)
    await pg.mouse.down(); await pg.mouse.up()


async def typing(pg, text, delay=45):
    await pg.keyboard.type(text, delay=delay)


async def scroll(pg, dy, ms=1200):
    n = 30
    for _ in range(n):
        await pg.mouse.wheel(0, dy / n)
        await pg.wait_for_timeout(ms // n)


async def login(p):
    br = await p.chromium.launch(channel="chrome", args=["--mute-audio"])
    ctx = await br.new_context(viewport={"width": W, "height": H})
    pg = await ctx.new_page()
    await pg.goto(B + "/login"); await pg.wait_for_timeout(1200)
    await pg.fill("input[type=email], input[name=email]", "aarav.demo@example.com")
    await pg.fill("input[type=password]", "Demo@12345"); await pg.keyboard.press("Enter")
    await pg.wait_for_url("**/dashboard", timeout=15000); await pg.wait_for_timeout(1500)
    await ctx.storage_state(path=os.path.join(HERE, "state.json"))
    await br.close()


# ── demos ──────────────────────────────────────────────────────────────────
def shot(pg, n):
    return pg.screenshot(path=os.path.join(HERE, "shots", f"r_{n}.png"))


async def tour(pg):
    await pg.goto(B + "/dashboard"); await pg.wait_for_timeout(3500)
    keep = pg.get_by_role("button", name="Keep going")
    if await keep.count():
        await click(pg, keep, 900); await pg.wait_for_timeout(1300)
    await glide(pg, 1380, 110, 900); await pg.wait_for_timeout(1400)
    await glide(pg, 1000, 280, 700); await pg.wait_for_timeout(700)
    await click(pg, pg.get_by_text("A Tour of This Year's Journey"), 900); await pg.wait_for_timeout(2500)
    await click(pg, pg.locator("video").first, 900); await pg.wait_for_timeout(7500)
    await glide(pg, 1085, 769, 700); await pg.wait_for_timeout(300)
    await click(pg, pg.get_by_role("button", name="1×").or_(pg.get_by_text("1×", exact=True)), 300)
    await pg.wait_for_timeout(900)
    await click(pg, pg.get_by_text("1.5×", exact=True).or_(pg.get_by_text("1.5x", exact=True)), 500)
    await glide(pg, 1380, 560, 900); await pg.wait_for_timeout(4500)


async def checkpoint(pg):
    await pg.goto(B + "/library"); await pg.wait_for_timeout(1500)
    await pg.get_by_text("From Wonder to Investigation").first.click(); await pg.wait_for_timeout(3000)
    await pg.evaluate("() => { const v = document.querySelector('video'); v.muted = true; v.play(); }")
    await pg.wait_for_timeout(2500)
    await pg.evaluate("() => { const v = document.querySelector('video'); v.currentTime = v.duration - 14; }")
    await glide(pg, 1000, 650, 600)
    await pg.get_by_text("QUICK CONCEPT CHECK", exact=False).wait_for(timeout=20000)
    await pg.wait_for_timeout(1800)
    await click(pg, pg.get_by_text("Asking testable questions"), 900); await pg.wait_for_timeout(700)
    await click(pg, pg.get_by_role("button", name="Submit Answer"), 700); await pg.wait_for_timeout(4200)
    await shot(pg, "cp2")
    await glide(pg, 900, 700, 900); await pg.wait_for_timeout(1500)


async def practice(pg):
    await pg.goto(B + "/practice"); await pg.wait_for_timeout(2200)
    await click(pg, pg.get_by_text("Start MCQ sprint"), 900); await pg.wait_for_timeout(1800)
    await click(pg, pg.get_by_text("Science", exact=True), 800); await pg.wait_for_timeout(600)
    await click(pg, pg.get_by_role("button", name="5", exact=True), 700); await pg.wait_for_timeout(500)
    await click(pg, pg.get_by_role("button", name="Start 5 questions"), 800); await pg.wait_for_timeout(2200)
    await shot(pg, "mcq1")
    for i in range(3):
        opts = pg.locator(".kp-answers button")
        await click(pg, opts.nth((i * 2 + 1) % 4), 800); await pg.wait_for_timeout(600)
        await click(pg, pg.get_by_role("button", name="Confirm answer"), 700); await pg.wait_for_timeout(3000)
        if i == 0:
            await shot(pg, "mcq2")
            print("after confirm:", [b for b in await pg.locator("button").all_inner_texts() if b.strip()][-6:])
        if i < 2:
            nxt = pg.locator("button", has_text=re.compile(r"^\s*(Next|Continue)"))
            await click(pg, nxt, 700); await pg.wait_for_timeout(1200)


async def flashcards(pg):
    await pg.goto(B + "/practice/flashcards"); await pg.wait_for_timeout(2000)
    await click(pg, pg.locator("button", has_text="13 cards"), 800); await pg.wait_for_timeout(500)
    await click(pg, pg.get_by_role("button", name="Start deck"), 800); await pg.wait_for_timeout(2200)
    await shot(pg, "fc1")
    for i in range(3):
        await glide(pg, 700, 450, 600); await pg.wait_for_timeout(1200)
        await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(2400)
        if i == 0: await shot(pg, "fc2")
        rate = pg.get_by_role("button", name="Good").or_(pg.get_by_role("button", name="Easy"))
        if await rate.count():
            await click(pg, rate, 700)
        else:
            await pg.keyboard.press("3")
        await pg.wait_for_timeout(1300)


async def voice(pg):
    answers = json.load(open(os.path.join(HERE, "viva.json")))
    await pg.goto(B + "/practice/voice"); await pg.wait_for_timeout(2000)
    await click(pg, pg.locator("button", has_text="11 prompts"), 800); await pg.wait_for_timeout(500)
    await click(pg, pg.get_by_text("3 questions"), 700); await pg.wait_for_timeout(500)
    await click(pg, pg.get_by_role("button", name="Start talking"), 800)
    dead_from()
    await pg.wait_for_function("() => { const i = document.querySelector('input[aria-label=\"Type your answer\"]'); return i && !i.disabled; }", timeout=60000)
    await pg.wait_for_timeout(600); dead_to()
    await pg.wait_for_timeout(2500)
    body = await pg.locator("body").inner_text()
    ans = next((a for q, a in answers.items() if q in body), None)
    print("answer found:", bool(ans))
    await click(pg, pg.get_by_label("Type your answer"), 800)
    await typing(pg, ans or "I am not sure.", 16)
    await pg.wait_for_timeout(500); await pg.keyboard.press("Enter")
    await pg.wait_for_timeout(1500); dead_from()
    try:
        await pg.wait_for_function("() => /2 of 3|Thinking/.test(document.body.innerText) && !/Thinking|Checking what you said/.test(document.body.innerText)", timeout=45000)
    except Exception:
        await shot(pg, "vfail"); print((await pg.locator("body").inner_text())[-900:].replace("\n", " | "))
    dead_to(); await pg.wait_for_timeout(5000); await shot(pg, "v2")
    await glide(pg, 1200, 420, 1000); await pg.wait_for_timeout(3000)


async def doubts(pg):
    await pg.goto(B + "/doubts/class"); await pg.wait_for_timeout(2500)
    await click(pg, pg.get_by_text("Why is any number to the power 0 equal to 1?"), 900); await pg.wait_for_timeout(3500)
    await shot(pg, "d1")
    await scroll(pg, 300, 900); await pg.wait_for_timeout(1500)
    await click(pg, pg.get_by_role("link", name="Ask AI").or_(pg.get_by_role("button", name="Ask AI")), 900); await pg.wait_for_timeout(2000)
    await click(pg, pg.get_by_role("button", name="New chat"), 800); await pg.wait_for_timeout(1200)
    await click(pg, pg.get_by_placeholder("Ask anything from your syllabus"), 800)
    await typing(pg, "Why do we write very big numbers like 3,84,400 km in scientific notation?", 40)
    await pg.wait_for_timeout(400); await pg.keyboard.press("Enter")
    await pg.wait_for_timeout(1500); dead_from()
    try:
        await pg.wait_for_function("() => document.body.innerText.split('scientific notation?')[1]?.length > 300", timeout=60000)
    except Exception:
        await shot(pg, "dfail"); print((await pg.locator("body").inner_text())[-700:].replace("\n", " | "))
    dead_to(); await pg.wait_for_timeout(5000); await shot(pg, "d2")
    await scroll(pg, 400, 1500); await pg.wait_for_timeout(1500)
    await glide(pg, 1000, 500, 900); await pg.wait_for_timeout(2500)


async def progress(pg):
    await pg.goto(B + "/performance"); await pg.wait_for_timeout(3000)
    await glide(pg, 800, 420, 900); await pg.wait_for_timeout(1200)
    await scroll(pg, 420, 1400); await pg.wait_for_timeout(1500)
    await scroll(pg, -420, 900)
    await click(pg, pg.get_by_role("button", name="Leaderboard").or_(pg.get_by_role("tab", name="Leaderboard")), 900)
    await pg.wait_for_timeout(3000)
    await glide(pg, 1100, 600, 900); await pg.wait_for_timeout(800)
    await scroll(pg, 380, 1400); await pg.wait_for_timeout(2000)


async def mobile(pg):
    await pg.goto(B + "/dashboard"); await pg.wait_for_timeout(3000)
    keep = pg.get_by_role("button", name="Keep going")
    if await keep.count():
        await click(pg, keep, 600); await pg.wait_for_timeout(1000)
    await scroll(pg, 650, 2000); await pg.wait_for_timeout(1200)
    await scroll(pg, 650, 2000); await pg.wait_for_timeout(1200)
    await pg.goto(B + "/performance?tab=leaderboard"); await pg.wait_for_timeout(2500)
    await scroll(pg, 500, 1800); await pg.wait_for_timeout(1500)
    await shot(pg, "m1")



AUDIO_DEMOS = {"viva2"}


async def save_audio(pg, name, extra):
    import base64
    adir = os.path.join(RAW, name + "_audio"); shutil.rmtree(adir, ignore_errors=True); os.makedirs(adir)
    clips = []
    for i, c in enumerate(await pg.evaluate("window.__export()")):
        f = os.path.join(adir, f"elena{i}.s16"); open(f, "wb").write(base64.b64decode(c["pcm"]))
        clips.append({"file": f, "rate": c["rate"], "t": (c["t"] - WALL0[0]) / 1000})
    for i, line in enumerate(await pg.evaluate("window.__lines")):
        aiff, wav = os.path.join(adir, f"line{i}.aiff"), os.path.join(adir, f"line{i}.wav")
        subprocess.run(["say", "-v", "Tara", "-r", "185", "-o", aiff, line["text"]], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", aiff, "-ar", "48000", "-ac", "1", wav], check=True)
        clips.append({"file": wav, "rate": 48000, "t": (line["t"] - WALL0[0]) / 1000, "wav": True, "fit": line["ms"] / 1000})
    clips += extra
    json.dump(clips, open(os.path.join(RAW, name + ".audio.json"), "w"))
    print("audio clips", len(clips))


async def viva2(pg):
    import base64
    index = json.load(open(os.path.join(HERE, "answers", "index.json")))
    await pg.goto(B + "/practice/voice"); await pg.wait_for_timeout(2000)
    await click(pg, pg.locator("button", has_text="11 prompts"), 800); await pg.wait_for_timeout(500)
    await click(pg, pg.get_by_text("3 questions"), 700); await pg.wait_for_timeout(500)
    await click(pg, pg.get_by_role("button", name="Start talking"), 800)
    extra = []
    for turn in range(1):
        await pg.wait_for_function("() => { const i = document.querySelector('input[aria-label=\"Type your answer\"]'); return i && !i.disabled; }", timeout=90000)
        await pg.wait_for_timeout(900)
        body = await pg.locator("body").inner_text()
        q = next((q for q in index if q in body), None)
        print("question found:", bool(q))
        scores = len(__import__("re").findall(r"\b\d{1,3}%", body))
        wav = os.path.join(HERE, "answers", index[q] + ".wav")
        dur = await pg.evaluate("(b) => window.__speak(b)", base64.b64encode(open(wav, "rb").read()).decode())
        extra.append({"file": wav, "rate": 48000, "t": (await pg.evaluate("window.__spoke") - WALL0[0]) / 1000, "wav": True})
        await glide(pg, 640, 520, 900)
        await pg.wait_for_timeout(int(dur * 1000) + 1200)
        dead_from()
        # Elena's reply arrives as a new conversation bubble once she has marked the answer
        try:
            await pg.wait_for_function(f"() => (document.body.innerText.match(/\\b\\d{{1,3}}%/g) || []).length > {scores}", timeout=60000)
        except Exception:
            await shot(pg, "vvfail"); print((await pg.locator("body").inner_text())[-700:].replace("\\n", " | ")); raise
        dead_to()
        await pg.wait_for_timeout(9000 if turn == 0 else 7000)
        await shot(pg, f"vv{turn}")
    await save_audio(pg, "viva2", extra)


async def testask(pg):
    await pg.goto(B + "/practice/mcq"); await pg.wait_for_timeout(2000)
    await click(pg, pg.locator("button", has_text="19 questions"), 800); await pg.wait_for_timeout(400)
    await click(pg, pg.get_by_text("Exam", exact=True), 700); await pg.wait_for_timeout(400)
    await click(pg, pg.get_by_role("button", name="5", exact=True), 600); await pg.wait_for_timeout(400)
    await click(pg, pg.locator("button", has_text=re.compile(r"^\s*Start")), 800); await pg.wait_for_timeout(2000)
    await shot(pg, "ta0")
    for i in range(5):
        await click(pg, pg.locator(".kp-answers button").nth((i * 3 + 1) % 4), 600); await pg.wait_for_timeout(400)
        nxt = pg.locator("button", has_text=re.compile(r"^\s*(Confirm|Next|Finish|Submit|See result)"))
        await click(pg, nxt.last, 600); await pg.wait_for_timeout(900)
        nxt2 = pg.locator("button", has_text=re.compile(r"^\s*(Next|Finish|Submit|See result)"))
        if i == 4 and await nxt2.count():
            await click(pg, nxt2.last, 600)
    await pg.wait_for_timeout(2500); await shot(pg, "ta1")
    missed = next((b.split("\n", 1)[1] for b in await pg.locator("button").all_inner_texts() if b.startswith("Missed:")), "")
    missed = re.split(r"[,?:]", missed)[0].strip()[:70]
    print("missed:", missed)
    await scroll(pg, 300, 900); await pg.wait_for_timeout(1500)
    await pg.goto(B + "/doubts/ask"); await pg.wait_for_timeout(1800)
    await click(pg, pg.get_by_role("button", name="New chat"), 800); await pg.wait_for_timeout(900)
    await click(pg, pg.get_by_placeholder("Ask anything from your syllabus"), 800)
    await typing(pg, f"I got this wrong in my test: {missed}. Can you explain it simply?", 34)
    await pg.wait_for_timeout(400); await pg.keyboard.press("Enter")
    await pg.wait_for_timeout(1500); dead_from()
    await pg.wait_for_function("() => document.body.innerText.split('explain it simply?')[1]?.length > 300", timeout=60000)
    dead_to(); await pg.wait_for_timeout(6000); await shot(pg, "ta2")
    await scroll(pg, 350, 1500); await pg.wait_for_timeout(1500)


DEMOS = {"tour": tour, "checkpoint": checkpoint, "practice": practice, "flashcards": flashcards,
         "voice": voice, "doubts": doubts, "progress": progress, "mobile": mobile, "viva2": viva2, "testask": testask}


async def main():
    async with async_playwright() as p:
        if not os.path.exists(os.path.join(HERE, "state.json")) or "--login" in sys.argv:
            await login(p)
        for name in [a for a in sys.argv[1:] if not a.startswith("--")]:
            br = await p.chromium.launch(channel="chrome", args=["--mute-audio", "--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream",
                      "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + os.path.join(HERE, "silence.wav")])
            vdir = os.path.join(RAW, name + "_tmp"); shutil.rmtree(vdir, ignore_errors=True)
            mobile = name.startswith("mobile")
            size = {"width": 390, "height": 844} if mobile else {"width": W, "height": H}
            ctx = await br.new_context(viewport=size, storage_state=os.path.join(HERE, "state.json"), permissions=["microphone"],
                                       device_scale_factor=1, record_video_dir=vdir, record_video_size=size,
                                       is_mobile=mobile, has_touch=mobile)
            await ctx.add_init_script(CURSOR)
            if name in AUDIO_DEMOS: await ctx.add_init_script(AUDIO_HOOK)
            pg = await ctx.new_page(); T0[0] = time.monotonic(); WALL0[0] = time.time() * 1000; CUTS.clear()
            try:
                await DEMOS[name](pg)
            finally:
                await ctx.close(); await br.close()
            src = os.path.join(vdir, os.listdir(vdir)[0])
            shutil.move(src, os.path.join(RAW, name + ".webm")); shutil.rmtree(vdir)
            json.dump(CUTS, open(os.path.join(RAW, name + ".cuts.json"), "w"))
            print("recorded", name, CUTS)

asyncio.run(main())
