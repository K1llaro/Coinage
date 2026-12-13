import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-brand text-brand-foreground shadow-[0_12px_30px_-14px_var(--brand)] hover:brightness-105 active:scale-[0.985]",
        secondary:
          "bg-muted text-foreground ring-1 ring-inset ring-border hover:bg-muted/70 active:scale-[0.985]",
        outline:
          "border border-border bg-card/40 text-foreground hover:bg-muted hover:text-foreground",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        subtle: "bg-foreground/[0.04] text-foreground hover:bg-foreground/[0.07]",
        destructive: "bg-coral text-white shadow-[0_12px_30px_-14px_var(--coral)] hover:brightness-105",
        violet:
          "bg-violet text-white shadow-[0_14px_32px_-16px_var(--violet)] hover:brightness-105 active:scale-[0.985]",
        link: "text-brand underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 [&_svg]:size-4",
        sm: "h-8 gap-1.5 rounded-lg px-3 text-xs [&_svg]:size-3.5",
        lg: "h-12 rounded-[14px] px-6 text-[15px] [&_svg]:size-[18px]",
        icon: "size-9 p-0 [&_svg]:size-4",
        "icon-sm": "size-8 p-0 [&_svg]:size-3.5",
        "icon-lg": "size-11 p-0 [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
