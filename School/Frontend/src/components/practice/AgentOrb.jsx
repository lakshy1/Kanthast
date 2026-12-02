// Elena's presence: a living plasma sphere drawn by a WebGL shader. Its surface, glow and halo follow the real
// loudness of whoever is talking, and its colour tells the state: blue speaking, green listening, violet thinking.
import { useEffect, useRef, useState } from "react";

const PALETTES = {
  speaking: [[0.12, 0.2, 0.82], [0.28, 0.62, 1], [0.86, 0.97, 1]],
  listening: [[0.02, 0.42, 0.42], [0.1, 0.84, 0.66], [0.8, 1, 0.92]],
  thinking: [[0.3, 0.12, 0.74], [0.66, 0.44, 1], [0.98, 0.86, 1]],
  idle: [[0.2, 0.26, 0.58], [0.44, 0.56, 0.9], [0.86, 0.9, 1]],
};

const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";

const FRAGMENT = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime, uLevel, uSwirl;
uniform vec3 uA, uB, uC;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.0 / min(uRes.x, uRes.y);
  float r = length(p), a = atan(p.y, p.x), t = uTime, L = uLevel;
  vec2 dir = p / max(r, 1e-4);

  // the surface: slow lobes always, sharper ripples as the voice gets louder
  float n = noise(dir * 1.5 + vec2(t * 0.35, -t * 0.27)) * 0.7 + noise(dir * 3.1 - t * 0.5) * 0.3;
  float wob = sin(a * 3.0 + t * 1.3) * 0.5 + sin(a * 5.0 - t * 1.9) * 0.3 + sin(a * 8.0 + t * 2.7) * 0.2;
  float R = 0.5 + L * 0.07 + (n - 0.5) * (0.03 + L * 0.07) + wob * (0.008 + L * 0.03);
  float inside = smoothstep(R + px, R - px, r);

  // inside: swirling plasma seen through a glass sphere
  float z = sqrt(max(0.0, 1.0 - (r / R) * (r / R)));
  vec3 normal = vec3(p / R, z);
  vec3 light = normalize(vec3(-0.45, 0.55, 0.8));
  vec2 q = p * (1.7 - 0.6 * z);
  float speed = 0.22 + uSwirl * 0.55 + L * 0.7;
  vec2 w = vec2(fbm(q * 1.3 + vec2(0.0, t * speed)), fbm(q * 1.3 + vec2(5.2, -t * speed * 0.8)));
  float plasma = fbm(q * 1.8 + w * 2.4 + t * 0.12);
  vec3 col = mix(uA, uB, smoothstep(0.25, 0.8, plasma));
  col = mix(col, uC, pow(smoothstep(0.55, 0.95, plasma), 2.0) * (0.55 + L * 0.9));
  col *= 0.78 + 0.32 * max(dot(normal, light), 0.0);
  col += uC * pow(z, 3.0) * (0.12 + L * 0.35); // a lit core, so it glows from within
  col += uC * pow(1.0 - z, 2.5) * (0.55 + L * 0.7);
  col += pow(max(dot(reflect(-light, normal), vec3(0, 0, 1)), 0.0), 24.0) * 0.4;

  // outside: glow, a halo that breathes with the voice, and two slow orbit arcs
  float glow = exp(-max(r - R, 0.0) * 8.0) * (0.3 + L * 0.9);
  float ringR = 0.75 + L * 0.06 + (n - 0.5) * 0.04 * L;
  float ring = smoothstep(px * 1.6, 0.0, abs(r - ringR)) * (0.22 + L * 0.6);
  float f1 = fract(a / 6.2832 * 2.0 + t * 0.05), f2 = fract(-a / 6.2832 * 3.0 + t * 0.035);
  float arcs = smoothstep(px * 1.4, 0.0, abs(r - 0.9)) * smoothstep(0.0, 0.03, f1) * smoothstep(0.32, 0.29, f1) * 0.45
             + smoothstep(px * 1.2, 0.0, abs(r - 0.84)) * smoothstep(0.0, 0.02, f2) * smoothstep(0.14, 0.12, f2) * (0.25 + uSwirl * 0.5);
  float halo = clamp(glow * (1.0 - inside) + ring + arcs, 0.0, 1.0) * smoothstep(1.0, 0.8, r); // fades out before the canvas edge

  vec4 body = vec4(col, 1.0) * inside;
  gl_FragColor = body + vec4(mix(uB, uC, 0.45) * halo, halo) * (1.0 - body.a);
}`;

function compile(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

/** `mode`: speaking | listening | thinking | idle. `level()` is read every frame and returns 0 to 1. */
export default function AgentOrb({ mode, level }) {
  const canvasRef = useRef(null);
  const live = useRef({ mode, level });
  live.current = { mode, level };
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    let program;
    try {
      if (!gl) throw new Error("no WebGL");
      program = compile(gl);
    } catch {
      setFallback(true);
      return undefined;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["uRes", "uTime", "uLevel", "uSwirl", "uA", "uB", "uC"].map((name) => [name, gl.getUniformLocation(program, name)]));

    const size = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const resize = new ResizeObserver(size);
    resize.observe(canvas);
    size();

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const colours = PALETTES.idle.map((c) => [...c]);
    let smooth = 0, swirl = 0, clock = 0, last = performance.now(), frame = 0;
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { mode: m, level: read } = live.current;
      const target = PALETTES[m] || PALETTES.idle;
      colours.forEach((c, i) => c.forEach((v, k) => { c[k] = v + (target[i][k] - v) * Math.min(1, dt * 4); }));
      const raw = still.matches ? 0 : m === "speaking" ? read?.("elena") || 0 : m === "listening" ? read?.("mic") || 0 : 0;
      // quick to rise, slow to fall, like a level meter, so syllables read as pulses and not flicker
      smooth += (raw - smooth) * Math.min(1, dt * (raw > smooth ? 22 : 5));
      swirl += ((m === "thinking" ? 1 : 0) - swirl) * Math.min(1, dt * 3);
      if (!still.matches) clock += dt * (1 + smooth * 1.5);
      const breath = m === "idle" ? 0.05 + 0.04 * Math.sin(clock * 1.6) : 0.02;

      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, clock);
      gl.uniform1f(u.uLevel, Math.max(smooth, breath));
      gl.uniform1f(u.uSwirl, swirl);
      gl.uniform3fv(u.uA, colours[0]);
      gl.uniform3fv(u.uB, colours[1]);
      gl.uniform3fv(u.uC, colours[2]);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  if (fallback) {
    return (
      <span className={`elena-orb-wrap ${mode === "speaking" ? "is-speaking" : mode === "listening" ? "is-listening" : ""}`} aria-hidden="true">
        <span className="elena-orb-ring elena-orb-ring-1" />
        <span className="elena-orb-ring elena-orb-ring-2" />
        <span className="elena-orb-core" />
      </span>
    );
  }
  return <canvas ref={canvasRef} className="agent-orb-canvas" aria-hidden="true" />;
}
