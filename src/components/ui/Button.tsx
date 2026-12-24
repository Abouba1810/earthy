"use client";

import { forwardRef } from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "impact" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};

const variants: Record<string, string> = {
  primary: "border-ink bg-accent text-white shadow-toy hover:bg-[#1f7cf0] active:translate-y-[3px] active:shadow-none disabled:bg-accent/50",
  secondary: "border-ink bg-surface text-ink shadow-toy hover:bg-canvas active:translate-y-[3px] active:shadow-none",
  ghost: "border-transparent bg-transparent text-accent shadow-none hover:bg-accent/10 active:translate-y-[1px]",
  impact: "border-ink bg-mint text-white shadow-toy hover:brightness-95 active:translate-y-[3px] active:shadow-none disabled:bg-mint/50",
  danger: "border-ink bg-coral text-white shadow-toy hover:brightness-95 active:translate-y-[3px] active:shadow-none",
};

const sizes: Record<string, string> = {
  sm: "text-xs px-3.5 py-1.5 rounded-xl min-h-[34px] border-2",
  md: "text-sm px-4 py-2.5 rounded-2xl min-h-[46px] border-[3px]",
  lg: "text-base font-bold px-5 py-3 rounded-2xl min-h-[52px] border-[3px]",
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, className = "", children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-display font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-70 ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
});
