"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// The hub's toasts: a dark card in the page's text color, so they read at a
// glance over the light hub without a border. unstyled drops sonner's own look;
// it still stacks, swipes and animates them. Status colors are lighter than
// the page's, to stay clear on the dark card
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "flex w-full items-center gap-3 rounded-2xl bg-foreground px-4 py-3 text-white shadow-[0_12px_32px_rgba(0,0,0,0.22)]",
          content: "min-w-0 flex-1",
          title: "text-[14px] leading-snug font-medium",
          description: "mt-0.5 text-[13px] leading-snug text-white/60",
          icon: "flex size-4 shrink-0 items-center justify-center",
          // Undo and the like: a soft pill on the card, not a second button style
          actionButton: "-my-1 -mr-1.5 shrink-0 cursor-pointer rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-medium text-white transition hover:bg-white/25 active:scale-95",
          cancelButton: "-my-1 shrink-0 cursor-pointer rounded-full px-2.5 py-1.5 text-[13px] font-medium text-white/60 transition hover:text-white",
          success: "[&_[data-icon]]:text-[#5fd38d]",
          error: "[&_[data-icon]]:text-[#ff6b6b]",
          warning: "[&_[data-icon]]:text-[#ffb547]",
          info: "[&_[data-icon]]:text-white/70",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
