// Plain module (no "use client") so server pages can call buttonClass().

export type Variant = "primary" | "secondary" | "ghost" | "danger" | "warning";
export type Size = "sm" | "md";

export const VARIANT: Record<Variant, string> = {
  primary: "bg-teal-500 text-ocean-950 hover:bg-teal-400 font-semibold",
  secondary: "border border-white/15 text-slate-200 hover:bg-white/5 hover:border-white/25",
  ghost: "text-slate-300 hover:bg-white/5 hover:text-white",
  danger: "bg-red-500/10 text-red-300 border border-red-500/25 hover:bg-red-500/20",
  warning: "bg-amber-500/10 text-amber-300 border border-amber-500/25 hover:bg-amber-500/20",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${VARIANT[variant]} ${SIZE[size]} ${extra}`;
}

