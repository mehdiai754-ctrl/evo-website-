import Link from "next/link";
import type { ComponentProps } from "react";

const variants = {
  primary: "bg-ink text-paper hover:bg-ink/85",
  outline: "border border-ink text-ink hover:bg-ink hover:text-paper",
  ghost: "text-ink underline-offset-4 hover:underline",
} as const;

type Variant = keyof typeof variants;

export function buttonClass(variant: Variant = "primary", className = "") {
  return `eyebrow inline-flex min-h-12 items-center justify-center gap-2 px-6 transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${className}`;
}

export function Button({ variant, className, type = "button", ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({ variant, className, ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
