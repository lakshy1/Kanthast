import { Fragment, useEffect, useState } from "react";

// $x^2$, $$...$$ and \( ... \) become maths. A "$" next to a space or a digit ("$5 and $10") stays a price.
const MATH = /\$\$([^$]+?)\$\$|\$(?=\S)([^$\n]*?\S)\$(?!\d)|\\\(([^\n]+?)\\\)/g;

let katexPromise;
const loadKatex = () => (katexPromise ??= import("katex").then((m) => m.default || m));

/** Plain text with maths in it. KaTeX loads only when a post has maths, and draws MathML, so no font files ship. */
export default function MathText({ children }) {
  const text = String(children ?? "");
  const hasMath = new RegExp(MATH.source).test(text);
  const [katex, setKatex] = useState(null);
  useEffect(() => {
    if (hasMath) loadKatex().then(setKatex).catch(() => {});
  }, [hasMath]);
  if (!hasMath) return text;

  const parts = [];
  let last = 0;
  for (const m of text.matchAll(MATH)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ math: (m[1] ?? m[2] ?? m[3]).trim(), block: m[1] !== undefined, raw: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });

  return parts.map((part, i) => {
    if (part.text !== undefined) return <Fragment key={i}>{part.text}</Fragment>;
    if (!katex) return <Fragment key={i}>{part.raw}</Fragment>;
    const html = katex.renderToString(part.math, { output: "mathml", throwOnError: false, displayMode: part.block, trust: false });
    return <span key={i} className={part.block ? "block my-2" : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
  });
}
