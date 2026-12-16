import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "muted";
  dot?: boolean;
}

export function Badge({
  className,
  variant = "default",
  dot = true,
  children,
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-slate-900 text-white border-slate-900",
    success: "bg-emerald-50/90 text-emerald-700 border-emerald-200/80",
    warning: "bg-amber-50/90 text-amber-700 border-amber-200/80",
    danger: "bg-rose-50/90 text-rose-700 border-rose-200/80",
    info: "bg-teal-50/90 text-teal-700 border-teal-200/80",
    muted: "bg-slate-100/90 text-slate-600 border-slate-200/80",
  };

  const dotStyles: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-teal-400",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
    info: "bg-teal-600",
    muted: "bg-slate-400",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap",
        styles[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotStyles[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
