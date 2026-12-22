"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Loader2, RefreshCw, X } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { ATT_STATUS, RARITY, initials } from "@/lib/client";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ── Buttons ──────────────────────────────────────────────────────────────────

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
export function Button({
  variant = "primary",
  size,
  loading,
  icon,
  children,
  className,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md";
  loading?: boolean;
  icon?: React.ReactNode;
}) {
  const v = variant === "primary" ? "btn-primary" : variant === "secondary" ? "btn-secondary" : variant === "danger" ? "btn-danger" : "btn-ghost";
  return (
    <button type="button" className={cn(v, size === "sm" && "btn-sm", className)} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn("btn-icon", className)} {...rest}>
      {children}
    </button>
  );
}

// ── Layout bits ──────────────────────────────────────────────────────────────

export function PageHeader({
  title,
  sub,
  actions,
  eyebrow,
}: {
  title: string;
  sub?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {sub && <p className="page-sub max-w-2xl">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function Card({
  className,
  children,
  padded = true,
  variant = "panel",
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & {
  padded?: boolean;
  variant?: "panel" | "elevated" | "floating" | "data" | "deep" | "crystal" | "liquid" | "ambient";
}) {
  const glassCls =
    variant === "elevated" || variant === "crystal"
      ? "glass-crystal rounded-xl2"
      : variant === "floating" || variant === "liquid"
        ? "glass-liquid rounded-xl2"
        : variant === "data" || variant === "deep"
          ? "glass-deep rounded-xl2"
          : variant === "ambient"
            ? "glass-ambient rounded-xl2"
            : "card";
  return (
    <div className={cn(glassCls, padded && "card-pad", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ title, action, sub }: { title: React.ReactNode; action?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "primary" | "secondary" | "success" | "warning" | "danger" | "accent";
  className?: string;
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary/15 text-accent",
    secondary: "bg-secondary/15 text-secondary",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
    danger: "bg-danger/15 text-danger",
    accent: "bg-accent/15 text-accent",
  };
  return (
    <div className={cn("glass-elevated rounded-xl2 card-hover card-pad relative overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="kpi-num mt-2 text-2xl sm:text-3xl">{value}</p>
          {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
        </div>
        {icon && <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10", tones[tone])}>{icon}</div>}
      </div>
    </div>
  );
}

// ── Badges / avatars ─────────────────────────────────────────────────────────

type Tone = "primary" | "secondary" | "success" | "warning" | "danger" | "muted" | "accent" | "info";
const TONE_CLS: Record<Tone, string> = {
  primary: "bg-primary/15 text-accent",
  accent: "bg-accent/15 text-accent",
  secondary: "bg-secondary/15 text-secondary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-danger/15 text-danger",
  info: "bg-secondary/15 text-secondary",
  muted: "bg-line/15 text-muted",
};

export function Badge({ tone = "muted", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn("badge", TONE_CLS[tone], className)}>{children}</span>;
}

export function AttendanceBadge({ status, short }: { status: string | null | undefined; short?: boolean }) {
  if (!status) return <Badge tone="muted">—</Badge>;
  const s = ATT_STATUS[status] ?? { label: status, short: status, tone: "muted" as const };
  return <Badge tone={s.tone}>{short ? s.short : s.label}</Badge>;
}

export function RarityBadge({ rarity }: { rarity: string }) {
  const r = RARITY[rarity] ?? { label: rarity, cls: "bg-line/15 text-muted" };
  return <span className={cn("badge", r.cls)}>{r.label}</span>;
}

export function Avatar({ name, color, size = 36, className }: { name: string; color?: string | null; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-sm", className)}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36), background: `linear-gradient(135deg, ${color || "#8875FF"}, ${color || "#65DDF2"}bb)` }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function ProgressBar({ value, tone = "primary", className }: { value: number; tone?: Tone; className?: string }) {
  const bar: Record<string, string> = {
    primary: "from-primary to-accent",
    accent: "from-accent to-primary",
    secondary: "from-secondary to-primary",
    success: "from-success to-secondary",
    warning: "from-warning to-accent",
    danger: "from-danger to-warning",
    info: "from-secondary to-accent",
    muted: "from-line to-line",
  };
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-line/15", className)} role="progressbar" aria-valuenow={Math.max(0, Math.min(100, value))} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-700", bar[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

// ── States ───────────────────────────────────────────────────────────────────

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-primary", className)} />;
}

export function PageLoader({ label = "Загрузка…" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner className="h-7 w-7" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function CardsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-28 rounded-xl2" />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 rounded-xl" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-danger/15 text-danger">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <div>
        <p className="font-medium">Не удалось загрузить данные</p>
        <p className="mt-1 max-w-md text-sm text-muted">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>
          Повторить
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-accent">{icon}</div>}
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ── Form controls ────────────────────────────────────────────────────────────

export function Field({
  label,
  hint,
  error,
  children,
  className,
  required,
}: {
  label?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={cn("block", className)}>
      {label && (
        <span className="label">
          {label} {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-[11px] text-danger">{error}</span>}
    </label>
  );
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("input appearance-none bg-[length:14px] pr-9", className)} {...rest}>
      {children}
    </select>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label className={cn("flex cursor-pointer select-none items-center gap-3", disabled && "cursor-not-allowed opacity-60")}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn("relative h-6 w-11 rounded-full transition-colors duration-200", checked ? "bg-primary" : "bg-line/30")}
      >
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200", checked ? "left-[22px]" : "left-0.5")} />
      </button>
      {label && <span className="text-sm">{label}</span>}
    </label>
  );
}

// ── Modal ────────────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn("glass-modal relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl shadow-soft sm:rounded-3xl", widths[size])}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line/10 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
              </div>
              <IconButton label="Закрыть" onClick={onClose} className="-mr-2 -mt-1">
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line/10 px-5 py-4 sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { value: T; label: React.ReactNode; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-line/15 bg-ink/[0.025] p-1", className)} role="tablist">
      {tabs.map((t) => {
        const active = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
              active ? "text-on-primary" : "text-ink-2 hover:bg-elevated/60 hover:text-ink",
            )}
          >
            {active && (
              <motion.span
                layoutId="ep-tab-pill"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="absolute inset-0 rounded-xl bg-primary shadow-[0_8px_22px_-8px_rgb(var(--c-primary)/0.6)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {t.label}
              {t.count !== undefined && (
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", active ? "bg-white/20" : "bg-line/15")}>{t.count}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── Pagination ───────────────────────────────────────────────────────────────

export function Pagination({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
      <span>
        Показано {Math.min(total, (page - 1) * size + 1)}–{Math.min(total, page * size)} из {total}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Назад
        </Button>
        <span className="px-2 text-xs">
          {page} / {pages}
        </span>
        <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Вперёд
        </Button>
      </div>
    </div>
  );
}

// ── Misc ─────────────────────────────────────────────────────────────────────

export function LevelPill({ level, name, xp }: { level: number; name?: string; xp?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/15 px-2.5 py-1 text-2xs font-semibold text-primary">
      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">{level}</span>
      {name && <span>{name}</span>}
      {xp !== undefined && <span className="text-ink-2">· {xp} XP</span>}
    </span>
  );
}

export function ProgressRing({
  value,
  size = 84,
  stroke = 7,
  label,
  sub,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sub?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--c-border))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--c-primary))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="kpi-num text-sm text-ink">{label ?? `${clamped}%`}</span>
        {sub && <span className="text-[9px] text-muted">{sub}</span>}
      </div>
    </div>
  );
}

export function ActivityHeatmap({
  data,
}: {
  data: { date: string; count: number; label?: string }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10 md:grid-cols-15">
        {data.map((d) => {
          const ratio = d.count / max;
          const cls =
            d.count === 0
              ? "bg-elevated/70 border-border/60"
              : ratio >= 0.75
                ? "bg-primary border-primary/80 shadow-[0_0_12px_rgb(var(--c-primary)/0.38)]"
                : ratio >= 0.4
                  ? "bg-secondary/80 border-secondary/60"
                  : "bg-primary/35 border-primary/40";
          return (
            <div
              key={d.date}
              title={`${d.label || d.date}: ${d.count}`}
              className={cn("h-6 rounded-md border transition-transform hover:scale-110", cls)}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>Меньше активности</span>
        <div className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-border bg-elevated/70" />
          <span className="h-2.5 w-2.5 rounded-sm bg-primary/35" />
          <span className="h-2.5 w-2.5 rounded-sm bg-secondary/80" />
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
        </div>
        <span>Больше</span>
      </div>
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-border/60", className)} />;
}

export const Dialog = Modal;

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Подтвердите действие",
  message,
  confirmLabel = "Подтвердить",
  cancelLabel = "Отмена",
  tone = "danger",
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-muted">{message}</div>
    </Modal>
  );
}

export function Dropdown({
  trigger,
  items,
  align = "right",
}: {
  trigger: React.ReactNode;
  items: { label: string; icon?: React.ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          className={cn(
            "glass-strong absolute top-full z-40 mt-1.5 min-w-[180px] rounded-xl p-1 shadow-soft",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {items.map((it, idx) => (
            <button
              key={idx}
              type="button"
              disabled={it.disabled}
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors disabled:opacity-40",
                it.danger ? "text-danger hover:bg-danger/10" : "text-ink hover:bg-primary/10",
              )}
            >
              {it.icon}
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span className="group/tip relative inline-flex items-center">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink opacity-0 shadow-soft transition-opacity group-hover/tip:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("table-wrap", className)}>
      <table className="w-full">{children}</table>
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className,
  fallbackColor = "#8B5CF6",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackColor?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = React.useState(false);
  if (failed || !src) {
    return (
      <div
        className={cn("flex items-center justify-center bg-gradient-to-br from-surface via-elevated to-bg-alt text-muted", className)}
        style={{ backgroundImage: `radial-gradient(circle at 25% 20%, ${fallbackColor}35, transparent 65%)` }}
        role="img"
        aria-label={alt}
      >
        <span className="text-xs font-medium opacity-75">{alt.slice(0, 32)}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
