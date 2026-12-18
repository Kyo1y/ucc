"use client"

import * as React from "react"
import { DayPicker, getDefaultClassNames } from "react-day-picker"
import { cn } from "cn"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

// react-day-picker styled with our tokens; its own stylesheet isn't loaded
function Calendar({ className, classNames, ...props }: React.ComponentProps<typeof DayPicker>) {
  const d = getDefaultClassNames()
  return (
    <DayPicker
      showOutsideDays
      weekStartsOn={1}
      className={cn("p-2 text-[14px]", className)}
      classNames={{
        root: d.root,
        months: "relative",
        month: "space-y-2",
        // month name centred between the arrows
        month_caption: "flex h-9 items-center justify-center font-medium",
        nav: "absolute inset-x-0 top-0 flex h-9 items-center justify-between",
        button_previous: NAV_BUTTON,
        button_next: NAV_BUTTON,
        month_grid: "border-collapse",
        weekdays: "flex",
        weekday: "w-9 text-[12px] font-normal text-muted-foreground",
        week: "mt-1 flex",
        day: "size-9 p-0 text-center",
        day_button:
          "size-9 cursor-pointer rounded-full transition-colors outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50",
        today: "font-semibold text-primary",
        // the selected day is a filled garnet circle
        selected: "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary",
        outside: "text-muted-foreground/50",
        disabled: "pointer-events-none opacity-40",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? <ChevronLeftIcon className="size-4" /> : <ChevronRightIcon className="size-4" />,
      }}
      {...props}
    />
  )
}

const NAV_BUTTON =
  "relative z-10 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"

export { Calendar }
