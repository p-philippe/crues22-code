import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import type { ButtonHTMLAttributes } from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1",
  {
    variants: {
      variant: {
        primary: "bg-navy text-white hover:bg-navy-2",
        ghost: "bg-transparent text-fg hover:bg-surface-2",
        outline: "border border-border bg-surface text-fg hover:bg-surface-2",
        subtle: "bg-surface-2 text-fg hover:bg-border",
        /** Bouton posé sur la carte : blanc, ombré. */
        chip: "border border-border bg-surface text-fg shadow-[0_1px_4px_rgb(16_33_50_/_0.16)] hover:bg-surface-2",
        "chip-on": "border border-navy bg-navy text-white shadow-[0_1px_4px_rgb(16_33_50_/_0.25)]",
      },
      size: {
        // 44 px de haut au moins : cible tactile (WCAG 2.5.5).
        sm: "h-11 rounded-full px-3.5 text-sm",
        md: "h-11 rounded-[10px] px-4 text-sm",
        icon: "size-11 rounded-[10px]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return <button className={twMerge(buttonVariants({ variant, size }), className)} {...props} />;
}
