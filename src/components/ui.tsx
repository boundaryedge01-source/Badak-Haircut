"use client";
import { Loader2, X } from "lucide-react";
import Image from "next/image";
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

type BtnVariant = "primary" | "secondary" | "ghost" | "brass" | "danger";
const btnStyle: Record<BtnVariant, string> = {
  primary:
    "bg-espresso text-cream hover:bg-espresso-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]",
  secondary: "bg-card text-ink border border-line hover:bg-raised",
  ghost: "text-ink-2 hover:bg-raised hover:text-ink",
  brass: "bg-brass text-espresso hover:bg-[#d3ae68]",
  danger: "bg-card text-neg border border-line hover:bg-[#f7e9e7]",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-[10px] font-medium",
        "transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]",
        "disabled:opacity-50 disabled:pointer-events-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-ink",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-[15px]",
        size === "lg" && "h-12 px-5 text-base",
        btnStyle[variant],
        className,
      )}
    >
      {loading && <Loader2 size={16} strokeWidth={1.75} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cx("rounded-2xl border border-line bg-card", className)}>{children}</div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-[13px] text-neg">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-[13px] text-ink-3">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cx(
        "h-11 w-full rounded-[10px] border border-line bg-card px-3 text-[15px] text-ink",
        "placeholder:text-ink-3 outline-none transition-[border-color,box-shadow] duration-150",
        "focus:border-brass-ink/60 focus:shadow-[0_0_0_3px_rgb(201_163_90/0.18)]",
        className,
      )}
    />
  );
}

export function Select({
  className,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cx(
        "h-11 w-full rounded-[10px] border border-line bg-card px-3 text-[15px] text-ink outline-none",
        "focus:border-brass-ink/60",
        className,
      )}
    >
      {children}
    </select>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-3">
      <Loader2 size={16} strokeWidth={1.75} className="animate-spin" />
      {label ?? "Memuat"}
    </div>
  );
}

export function Empty({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && <div className="mb-3 text-ink-3">{icon}</div>}
      <p className="font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-ink-3">{text}</p>}
    </div>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Image
      src="/logo.png"
      alt="Badak Haircut"
      width={size}
      height={Math.round(size * 1.04)}
      priority
    />
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "pos" | "neg" | "brass";
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center rounded-md px-2 text-xs font-medium",
        tone === "neutral" && "bg-raised text-ink-2",
        tone === "pos" && "bg-[#e3efe6] text-pos",
        tone === "neg" && "bg-[#f6e4e2] text-neg",
        tone === "brass" && "bg-[#f1e6cf] text-brass-ink",
      )}
    >
      {children}
    </span>
  );
}

/** Lembar bawah di HP, dialog di tengah pada layar lebar */
export function Sheet({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-espresso/50" onClick={onClose} />
      <div
        className={cx(
          "enter relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-bg sm:rounded-2xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg",
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg px-5 py-4">
          <h2 className="text-base font-medium">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex rounded-[10px] bg-raised p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-8 rounded-md px-3 text-sm transition-colors duration-150",
            value === o.value ? "bg-card text-ink shadow-[0_1px_2px_rgb(0_0_0/0.06)]" : "text-ink-2 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
