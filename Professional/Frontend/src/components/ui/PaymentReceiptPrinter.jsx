import { useCallback, useEffect, useMemo, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import { FaCheckCircle, FaCopy, FaCheck, FaRedo, FaReceipt } from "react-icons/fa";

const PAPER_THEMES = {
  light: {
    paper: "bg-white text-slate-900 border-slate-200",
    muted: "text-slate-500",
    divider: "border-slate-300",
    edge: "#ffffff",
    barcode: "bg-slate-900",
  },
  cream: {
    paper: "bg-[#FDFBF7] text-stone-900 border-stone-200",
    muted: "text-stone-500",
    divider: "border-stone-300",
    edge: "#FDFBF7",
    barcode: "bg-stone-900",
  },
  dark: {
    paper: "bg-slate-900 text-slate-100 border-slate-700",
    muted: "text-slate-400",
    divider: "border-slate-700",
    edge: "#0f172a",
    barcode: "bg-slate-100",
  },
};

function formatMoney(value, currency = "$") {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "number") return `${currency}${value.toFixed(2)}`;
  return String(value);
}

function formatReceiptDate(date) {
  const d = date ? new Date(date) : new Date();
  if (Number.isNaN(d.getTime())) return String(date || "");
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SerratedEdge({ color, flip = false }) {
  return (
    <div
      aria-hidden="true"
      className={`h-2.5 w-full overflow-hidden ${flip ? "rotate-180" : ""}`}
    >
      <svg
        viewBox="0 0 120 10"
        preserveAspectRatio="none"
        className="h-full w-full block"
      >
        <polygon
          fill={color}
          points="0,10 5,0 10,10 15,0 20,10 25,0 30,10 35,0 40,10 45,0 50,10 55,0 60,10 65,0 70,10 75,0 80,10 85,0 90,10 95,0 100,10 105,0 110,10 115,0 120,10"
        />
      </svg>
    </div>
  );
}

export function PaymentReceiptPrinter({
  status = "idle",
  merchant = "EasyUI Store",
  merchantSubtext = "Official Component Registry",
  merchantLogo,
  orderNumber = "#4821",
  date,
  items = [],
  item,
  subtotal,
  tax,
  discount,
  total = "$200.00",
  currency = "$",
  paymentMethod = "Apple Pay •••• 4242",
  message = "Thank you for your order!",
  autoPrint = true,
  printDuration = 4.2,
  showStatusCard = true,
  statusTitle = "Payment Complete",
  statusSubtitle = "Receipt has been issued",
  showActions = true,
  showBarcode = true,
  showCutEffect = true,
  paperTheme = "light",
  onPrintStart,
  onPrintComplete,
  onReplay,
  className = "",
}) {
  const prefersReducedMotion = useReducedMotion();
  const [printCycle, setPrintCycle] = useState(0);
  const [isPrinting, setIsPrinting] = useState(
    autoPrint || status === "printing"
  );
  const [copied, setCopied] = useState(false);

  const theme = PAPER_THEMES[paperTheme] || PAPER_THEMES.light;

  const lineItems = useMemo(() => {
    if (items && items.length > 0) return items;
    if (item) return [item];
    return [];
  }, [items, item]);

  const formattedDate = useMemo(() => formatReceiptDate(date), [date]);

  const startPrint = useCallback(() => {
    setIsPrinting(true);
    setPrintCycle((c) => c + 1);
    onPrintStart?.();
  }, [onPrintStart]);

  useEffect(() => {
    if (status === "printing" || autoPrint) {
      const t = setTimeout(() => startPrint(), 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [status, autoPrint, startPrint]);

  useEffect(() => {
    if (!isPrinting) return undefined;
    const ms = prefersReducedMotion ? 50 : Math.max(200, printDuration * 1000);
    const timer = setTimeout(() => {
      setIsPrinting(false);
      onPrintComplete?.();
    }, ms);
    return () => clearTimeout(timer);
  }, [isPrinting, printDuration, prefersReducedMotion, onPrintComplete]);

  const handleReplay = () => {
    onReplay?.();
    startPrint();
  };

  const handleCopy = async () => {
    const lines = [
      `${merchant} (${merchantSubtext})`,
      `Order: ${orderNumber}`,
      `Date: ${formattedDate}`,
      "--------------------------------",
      ...lineItems.map(
        (it) =>
          `${it.quantity ? `${it.quantity}x ` : ""}${it.name} — ${formatMoney(
            it.price,
            currency
          )}`
      ),
      "--------------------------------",
      subtotal !== undefined ? `Subtotal: ${formatMoney(subtotal, currency)}` : null,
      tax !== undefined ? `Tax: ${formatMoney(tax, currency)}` : null,
      discount !== undefined
        ? `Discount: -${formatMoney(discount, currency)}`
        : null,
      `Total: ${formatMoney(total, currency)}`,
      `Payment: ${paymentMethod}`,
      message,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const barcodeBars = useMemo(
    () => [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 1, 3, 2, 1, 4, 1, 2, 1, 3, 1, 2],
    []
  );

  return (
    <div className={`mx-auto w-full max-w-sm select-none ${className}`}>
      {showStatusCard && (
        <div className="mb-4 flex items-center gap-3 rounded-card border border-line bg-surface-raised px-4 py-3 shadow-e1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-positive-soft text-positive">
            <FaCheckCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{statusTitle}</p>
            <p className="truncate text-xs text-ink-muted">{statusSubtitle}</p>
          </div>
          <span className="rounded-full bg-surface-sunken px-2.5 py-0.5 font-mono text-xs text-ink-muted">
            {orderNumber}
          </span>
        </div>
      )}

      {/* Thermal Printer Chassis */}
      <motion.div
        animate={
          isPrinting && !prefersReducedMotion
            ? { x: [0, -1, 1, -0.5, 0.5, 0], y: [0, 0.5, -0.5, 0] }
            : { x: 0, y: 0 }
        }
        transition={
          isPrinting && !prefersReducedMotion
            ? { repeat: Infinity, duration: 0.14 }
            : { duration: 0.15 }
        }
        className="relative rounded-t-2xl border border-slate-700 bg-gradient-to-b from-slate-800 to-slate-900 px-5 pt-4 pb-3 shadow-e4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isPrinting
                  ? "animate-pulse bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : "bg-emerald-500"
              }`}
            />
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
              {isPrinting ? "Printing..." : "Ready"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isPrinting && !prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "linear" }}
                className="inline-block h-3 w-3 rounded-full border-2 border-slate-500 border-t-emerald-400"
              />
            )}
            <FaReceipt className="h-3.5 w-3.5 text-slate-400" />
          </div>
        </div>

        {/* Paper Exit Slot with Moving Thermal Printhead */}
        <div className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-950 shadow-inner ring-1 ring-white/10">
          {isPrinting && !prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              animate={{ x: ["-40%", "140%"] }}
              transition={{ repeat: Infinity, duration: 0.75, ease: "easeInOut", repeatType: "reverse" }}
              className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent"
            />
          )}
        </div>
      </motion.div>

      {/* Extruding Thermal Paper */}
      <div className="relative -mt-1.5 overflow-hidden px-3">
        <motion.div
          key={printCycle}
          initial={
            prefersReducedMotion
              ? { opacity: 1, y: 0 }
              : { y: "-100%", opacity: 0.4 }
          }
          animate={{ y: "0%", opacity: 1 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  duration: printDuration,
                  ease: [0.22, 1, 0.36, 1],
                }
          }
          className="relative origin-top drop-shadow-md"
        >
          <div className={`border-x px-5 pt-5 pb-4 font-mono text-xs ${theme.paper}`}>
            {/* Merchant Header */}
            <div className="text-center">
              {merchantLogo && (
                <div className="mx-auto mb-2 flex justify-center">
                  {merchantLogo}
                </div>
              )}
              <p className="font-sans text-base font-bold tracking-tight">
                {merchant}
              </p>
              {merchantSubtext && (
                <p className={`mt-0.5 text-[11px] ${theme.muted}`}>
                  {merchantSubtext}
                </p>
              )}
            </div>

            <div className={`my-3.5 border-t border-dashed ${theme.divider}`} />

            {/* Order Meta */}
            <div className={`flex justify-between text-[11px] ${theme.muted}`}>
              <span>ORDER {orderNumber}</span>
              <span>{formattedDate}</span>
            </div>

            <div className={`my-3.5 border-t border-dashed ${theme.divider}`} />

            {/* Line Items */}
            <div className="space-y-2">
              {lineItems.map((it, idx) => (
                <motion.div
                  key={`${it.name}-${idx}`}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: -6, filter: "blur(3px)" }
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { delay: Math.min(idx * 0.35 + 0.5, printDuration * 0.6), duration: 0.45 }
                  }
                  className="flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium leading-snug">
                      {it.quantity ? `${it.quantity}x ` : ""}
                      {it.name}
                    </p>
                    {it.description && (
                      <p className={`text-[10px] ${theme.muted}`}>{it.description}</p>
                    )}
                  </div>
                  <span className="shrink-0 font-semibold">
                    {formatMoney(it.price, currency)}
                  </span>
                </motion.div>
              ))}
            </div>

            <div className={`my-3.5 border-t border-dashed ${theme.divider}`} />

            {/* Totals */}
            <div className="space-y-1.5">
              {subtotal !== undefined && (
                <div className={`flex justify-between ${theme.muted}`}>
                  <span>Subtotal</span>
                  <span>{formatMoney(subtotal, currency)}</span>
                </div>
              )}
              {tax !== undefined && (
                <div className={`flex justify-between ${theme.muted}`}>
                  <span>Tax</span>
                  <span>{formatMoney(tax, currency)}</span>
                </div>
              )}
              {discount !== undefined && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>-{formatMoney(discount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-sm font-bold">
                <span>TOTAL</span>
                <span>{formatMoney(total, currency)}</span>
              </div>
            </div>

            <div className={`my-3.5 border-t border-dashed ${theme.divider}`} />

            {/* Payment Method & Footer */}
            <div className={`space-y-1 text-center text-[11px] ${theme.muted}`}>
              <p>Paid via {paymentMethod}</p>
              {message && <p className="pt-1 font-medium">{message}</p>}
            </div>

            {/* Thermal Barcode */}
            {showBarcode && (
              <div className="mt-4 flex flex-col items-center">
                <div className="flex h-8 items-stretch gap-[2px]">
                  {barcodeBars.map((w, i) => (
                    <span
                      key={i}
                      style={{ width: `${w}px` }}
                      className={`inline-block h-full ${theme.barcode} opacity-85`}
                    />
                  ))}
                </div>
                <span className={`mt-1 text-[10px] tracking-[0.2em] ${theme.muted}`}>
                  {orderNumber.replace("#", "")}004821
                </span>
              </div>
            )}
          </div>

          {showCutEffect && <SerratedEdge color={theme.edge} flip />}
        </motion.div>
      </div>

      {/* Action Buttons */}
      {showActions && (
        <div className="mt-4 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-sunken transition"
          >
            <FaRedo className="h-3 w-3" />
            Replay
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-sunken transition"
          >
            {copied ? (
              <>
                <FaCheck className="h-3 w-3 text-positive" />
                Copied
              </>
            ) : (
              <>
                <FaCopy className="h-3 w-3" />
                Copy Receipt
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export default PaymentReceiptPrinter;
