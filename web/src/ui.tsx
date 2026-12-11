import { type ReactNode, useEffect, useRef, useState } from "react";

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" ");

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-xl border bg-card", className)}>
      {title && (
        <header className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-medium">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type Tone = "neutral" | "blue" | "green" | "amber" | "red";
const toneClass: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  blue: "bg-primary/15 text-primary",
  green: "bg-success/15 text-success",
  amber: "bg-warning/15 text-warning",
  red: "bg-destructive/15 text-destructive",
};

export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium", toneClass[tone])}>{children}</span>
);

export function Button({ variant = "outline", className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "outline" | "primary" }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" ? "bg-primary text-primary-foreground hover:opacity-90" : "border hover:bg-accent",
        className,
      )}
    />
  );
}

export type MenuItem = { label: string; onSelect: () => void; disabled?: boolean; destructive?: boolean };

export function RowActions({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button aria-label="Row actions" onClick={() => setOpen(!open)} className="flex size-8 items-center justify-center rounded-lg hover:bg-accent">
        <svg viewBox="0 0 24 24" className="size-4" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border bg-popover p-1 shadow-lg">
          {items.map((item) => (
            <button
              key={item.label}
              disabled={item.disabled}
              onClick={() => { setOpen(false); item.onSelect(); }}
              className={cx("flex w-full items-center rounded-md px-2.5 py-1.5 text-left hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent", item.destructive && "text-destructive")}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <th className={cx("px-4 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground", className)}>{children}</th>
);
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => <td className={cx("px-4 py-2.5", className)}>{children}</td>;

export function ConfirmDialog({ message, onConfirm, onCancel }: { message: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4" onClick={onCancel}>
      <div className="w-full max-w-sm rounded-xl border bg-popover p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <p className="mb-5 font-medium">{message}</p>
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="primary" onClick={onConfirm}>Confirm</Button>
        </div>
      </div>
    </div>
  );
}
