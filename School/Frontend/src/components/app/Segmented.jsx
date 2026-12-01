import { haptic } from "../../native";

/** A row of pills where one is chosen. `options` is a list of [value, label]; `panel` selects the content that slides with it. */
export default function Segmented({ label, options, value, onChange, panel, className = "" }) {
  return (
    <div className={`seg ${className}`} role="group" aria-label={label} data-liquid="" data-panel={panel}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => { haptic("light"); onChange(key); }}>
          {text}
        </button>
      ))}
    </div>
  );
}
