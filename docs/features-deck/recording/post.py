"""raw/*.webm (+ .cuts.json) -> media/<name>.mp4 + .jpg poster. Lesson renders -> cover.mp4, lesson.mp4."""
import json, os, subprocess, sys
S = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
L = "/Users/lakshya/Projects/kanthast-lessons"
run = lambda *a: subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
ENC = ["-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]

def dur(f):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))

ONLY = os.environ.get("ONLY", "").split(",") if os.environ.get("ONLY") else None
for name in [n for n in ["tour", "checkpoint", "practice", "flashcards", "voice", "doubts", "progress", "mobile", "testask", "viva2"] if not ONLY or n in ONLY]:
    src = f"{S}/raw/{name}.webm"
    cuts = [c for c in (json.load(open(f"{S}/raw/{name}.cuts.json")) if os.path.exists(f"{S}/raw/{name}.cuts.json") else []) if c[1] and c[1] - c[0] > 2]
    keep, t = [], 0.9  # skip the first blank frames
    for a, b in cuts:
        keep.append((t, a + 0.7)); t = b - 0.5
    keep.append((t, dur(src) - 0.2))
    sel = "+".join(f"between(t,{a:.2f},{b:.2f})" for a, b in keep)
    scale = "scale=780:1688:flags=lanczos" if name == "mobile" else "scale=1920:1080:flags=lanczos"
    run("-i", src, "-vf", f"select='{sel}',setpts=N/FRAME_RATE/TB,fps=30,{scale}", "-an", *ENC, f"{OUT}/{name}.mp4")
    aj = f"{S}/raw/{name}.audio.json"
    if os.path.exists(aj):
        # place every voice clip at its moment in the cut video
        def at(t):
            out = 0.0
            for a, b in keep:
                if t >= b: out += b - a
                elif t >= a: return out + t - a
                else: return None
            return None
        ins, fl = [], []
        for c in json.load(open(aj)):
            t = at(c["t"])
            if t is None: continue
            ins += (["-i", c["file"]] if c.get("wav") else ["-f", "s16le", "-ar", str(c["rate"]), "-ac", "1", "-i", c["file"]])
            k = len(ins) // 2 if c.get("wav") else None
            idx = sum(1 for x in ins if x == "-i") - 1
            speed = 1.0
            if c.get("fit"):
                speed = min(1.25, max(1.0, dur(c["file"]) / c["fit"]))
            fl.append(f"[{idx + 1}:a]aresample=48000,atempo={speed:.3f},adelay={int(t * 1000)}:all=1[a{idx}]")
        n = len(fl)
        mix = "".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0:dropout_transition=0,volume=1.6,apad[aout]"
        vdur = dur(f"{OUT}/{name}.mp4")
        fl = [f.replace(f"[{i + 1}:a]", f"[{i}:a]", 1) for i, f in enumerate(fl)]
        run(*ins, "-filter_complex", ";".join(fl + [mix]), "-map", "[aout]", "-t", f"{vdur:.2f}", f"{S}/raw/{name}.mix.wav")
        run("-i", f"{OUT}/{name}.mp4", "-i", f"{S}/raw/{name}.mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", f"{OUT}/{name}.tmp.mp4")
        os.replace(f"{OUT}/{name}.tmp.mp4", f"{OUT}/{name}.mp4")
        print(name, "audio clips mixed:", n)
    run("-ss", "2", "-i", f"{OUT}/{name}.mp4", "-frames:v", "1", "-q:v", "3", f"{OUT}/{name}.jpg")
    print(name, round(dur(f"{OUT}/{name}.mp4"), 1), "s")

if ONLY: sys.exit(0)
# cover: real lesson shots, crossfaded, darkened on the left for the title
shots = [("c8-mathematics-ch02-t02", "Maths8_Ch2_T2_Exponents_and_Their_Laws", 20), ("c8-mathematics-ch02-t05", "Maths8_Ch2_T5_Linear_vs_Exponential_Growth_Thinking_Big", 60),
         ("c8-mathematics-ch02-t04", "Maths8_Ch2_T4_Powers_of_10_and_Scientific_Notation", 60), ("c8-mathematics-ch03-t01", "Maths8_Ch3_T1_How_Counting_Began", 60),
         ("c8-mathematics-ch02-t01", "Maths8_Ch2_T1_Folding_Paper_to_the_Moon", 60), ("c8-mathematics-ch03-t02", "Maths8_Ch3_T2_Roman_Numerals", 60)]
SEG, FADE = 3.2, 0.8
args, fc = [], []
for i, (d, f, t) in enumerate(shots):
    args += ["-ss", str(t), "-t", str(SEG), "-i", f"{L}/{d}/renders/{f}.mp4"]
    fc.append(f"[{i}:v]fps=30,scale=1920:1080,setsar=1,settb=AVTB[v{i}]")
prev = "v0"
for i in range(1, len(shots)):
    fc.append(f"[{prev}][v{i}]xfade=transition=fade:duration={FADE}:offset={i * (SEG - FADE):.2f}[x{i}]"); prev = f"x{i}"
grad = "geq=lum='lum(X,Y)*(0.18+0.82*min(1,max(0,(X-560)/900)))':cb='128+(cb(X,Y)-128)*(0.3+0.7*min(1,max(0,(X-560)/900)))':cr='128+(cr(X,Y)-128)*(0.3+0.7*min(1,max(0,(X-560)/900)))'"
fc.append(f"[{prev}]scale=1280:720:flags=lanczos,format=yuv420p[out]")
run(*args, "-filter_complex", ";".join(fc), "-map", "[out]", "-an", *ENC, f"{OUT}/cover.mp4")
run("-ss", "1", "-i", f"{OUT}/cover.mp4", "-frames:v", "1", "-q:v", "3", f"{OUT}/cover.jpg")
# lesson: 30 s of Ch 2.1 with its voice
run("-ss", "8", "-t", "30", "-i", f"{L}/c8-mathematics-ch02-t01/renders/Maths8_Ch2_T1_Folding_Paper_to_the_Moon.mp4",
    "-vf", "fps=30,fade=t=in:d=0.4,fade=t=out:st=29.3:d=0.7", "-af", "afade=t=in:d=0.4,afade=t=out:st=29:d=1", *ENC, "-c:a", "aac", "-b:a", "160k", f"{OUT}/lesson.mp4")
run("-ss", "6", "-i", f"{OUT}/lesson.mp4", "-frames:v", "1", "-q:v", "3", f"{OUT}/lesson.jpg")
print("cover", dur(f"{OUT}/cover.mp4"), "lesson", dur(f"{OUT}/lesson.mp4"))
