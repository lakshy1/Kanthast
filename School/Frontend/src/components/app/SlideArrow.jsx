import { FaChevronLeft, FaChevronRight } from "react-icons/fa6";
import { haptic } from "../../native";

/**
 * One slider arrow. At its edge it is marked disabled but stays focusable, so a keyboard user who
 * reaches the end is not thrown back to the top of the page.
 */
export default function SlideArrow({ direction, disabled, onGo, label, className = "" }) {
  const Icon = direction < 0 ? FaChevronLeft : FaChevronRight;
  return (
    <button
      type="button"
      className={`kb-round kb-slide ${className}`}
      aria-label={label}
      aria-disabled={disabled}
      onClick={() => { if (!disabled) { haptic("light"); onGo(direction); } }}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
