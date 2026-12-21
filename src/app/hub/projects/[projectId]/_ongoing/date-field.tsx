"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { fmtLong, fmtShort, localDate, localDay } from "../_sow/dates";
import { useOngoing } from "./store";

export function DateField({ value, onChange, label, disabled, max, className }: {
    value: string | null;
    onChange: (value: string | null) => void;
    label: string;
    disabled?: boolean;
    max?: string;
    className?: string;
}) {
    const { today } = useOngoing();
    const [open, setOpen] = useState(false);
    const selected = value ? localDate(value) : undefined;

    function pick(date: Date | undefined) {
        onChange(date ? localDay(date) : null);
        setOpen(false);
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                aria-label={`${label}: ${value ? fmtLong(value) : "Select date"}`}
                disabled={disabled}
                className={cn("inline-flex h-9 max-w-full items-center gap-2 rounded-lg bg-secondary px-3 text-left text-[14px] outline-none hover:bg-black/[0.07] focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50", className)}
            >
                <CalendarIcon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className={cn("min-w-0 truncate tabular-nums", !value && "text-muted-foreground/70")}>
                    {value ? (value.slice(0, 4) === today.slice(0, 4) ? fmtShort(value) : fmtLong(value)) : "Select date"}
                </span>
            </PopoverTrigger>
            <PopoverContent align="start" initialFocus={false}>
                <Calendar
                    autoFocus
                    mode="single"
                    selected={selected}
                    defaultMonth={selected ?? localDate(today)}
                    disabled={max ? { after: localDate(max) } : undefined}
                    onSelect={pick}
                />
                {value && (
                    <button type="button" className="mx-2 mb-1 rounded-md px-2 py-1 text-[13px] text-muted-foreground hover:bg-secondary" onClick={() => pick(undefined)}>
                        Clear date
                    </button>
                )}
            </PopoverContent>
        </Popover>
    );
}
