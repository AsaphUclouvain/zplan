import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border text-[13px] font-medium transition-[background-color,color,box-shadow,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 active:translate-y-px",
  {
    variants: {
      variant: {
        primary:
          "border-[color-mix(in_oklch,var(--primary)_80%,var(--tint-ink))] bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_oklch(0.2_0.05_196/0.25)] hover:bg-[color-mix(in_oklch,var(--primary)_90%,var(--tint-ink))]",
        outline:
          "border-input bg-card text-foreground shadow-[0_1px_2px_oklch(0.2_0.01_260/0.05)] hover:bg-muted aria-expanded:bg-muted",
        secondary:
          "border-input bg-card text-foreground shadow-[0_1px_2px_oklch(0.2_0.01_260/0.05)] hover:bg-muted",
        ghost:
          "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
        destructive:
          "border-transparent bg-destructive text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-[color-mix(in_oklch,var(--destructive)_88%,var(--tint-ink))]",
        muted: "border-transparent bg-muted text-muted-foreground hover:bg-accent hover:text-foreground",
        teritary: "border-transparent bg-primary-soft text-primary hover:bg-[color-mix(in_oklch,var(--primary)_14%,var(--tint-base))]"
      },
      size: {
        default: "h-9 px-3.5 [&_svg:not([class*='size-'])]:size-4",
        sm: "h-8 px-3 [&_svg:not([class*='size-'])]:size-4",
        xs: "h-7 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 px-6 text-sm",
        icon: "size-8 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "primary",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
