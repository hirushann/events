import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"
import { Tip } from "@/components/tooltip"
import { cn } from "cn"

// The styles live in src/app/globals.css (.btn …), shared with the landing page and guest pages, which use the
// classes directly. Four kinds: primary (`default`), secondary (`outline` and `secondary`), ghost, destructive.
const buttonVariants = cva("btn group/button", {
  variants: {
    variant: {
      default: "btn-primary",
      outline: "btn-secondary",
      secondary: "btn-secondary",
      ghost: "btn-ghost",
      destructive: "btn-destructive",
      link: "btn-link",
    },
    size: {
      default: "btn-md",
      xs: "btn-xs",
      sm: "btn-sm",
      lg: "btn-lg",
      icon: "btn-icon-md",
      "icon-xs": "btn-icon-xs",
      "icon-sm": "btn-icon-sm",
      "icon-lg": "btn-icon-lg",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
})

/** `pending` shows a spinner and blocks a second press while the action runs. An icon-only button with an `aria-label` gets a tooltip. */
function Button({
  className,
  variant = "default",
  size = "default",
  pending,
  tip,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants> & { pending?: boolean; /** Tooltip text when it should differ from the aria-label; `false` for none. */ tip?: string | false }) {
  const iconOnly = typeof size === "string" && size.startsWith("icon")
  const label = tip === false ? undefined : tip ?? props["aria-label"]
  const button = (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {pending && iconOnly ? null : children}
    </ButtonPrimitive>
  )
  return (iconOnly || tip) && label && !disabled && !pending ? <Tip label={label}>{button}</Tip> : button
}

export { Button, buttonVariants }
