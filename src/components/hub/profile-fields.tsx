"use client";

import { Combobox } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";
import { FIELD } from "@/components/hub/ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PHONE_JUNK } from "@/domain/phone";
import { UNION_MAJORS, type UnionMajor } from "@/lib/majors";

// The fields for a member's own details, shared by Edit profile and the onboarding.
// The form holds the values and errors; the server action does the checking

export const FORM_LABEL = "text-[13px] font-medium text-muted-foreground";

export function FieldError({ id, children }: { id?: string; children?: React.ReactNode }) {
    if (!children) return null;
    return <p id={id} className="text-[13px] text-destructive">{children}</p>;
}

type TextFieldProps = { value: string; onChange: (v: string) => void; error?: string };

export function PhoneField({ value, onChange, error }: TextFieldProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone" className={FORM_LABEL}>Phone</Label>
            <Input
                id="phone"
                // tel: phones open the dial pad
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                className={FIELD}
                value={value}
                // typing only: anything that isn't a phone character never makes it into the field
                onChange={(e) => onChange(e.target.value.replace(PHONE_JUNK, ""))}
                placeholder="(518) 555-0100"
                aria-invalid={!!error}
                aria-describedby={error ? "phone-error" : undefined}
            />
            <FieldError id="phone-error">{error}</FieldError>
        </div>
    );
}

export function ClassYearField({ value, onChange, error }: TextFieldProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor="class-year" className={FORM_LABEL}>Class year</Label>
            <Input
                id="class-year"
                // numeric: phones open the number pad
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                className={FIELD}
                value={value}
                onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
                placeholder="2028"
                aria-invalid={!!error}
                aria-describedby={error ? "class-year-error" : undefined}
            />
            <FieldError id="class-year-error">{error}</FieldError>
        </div>
    );
}

// ---- majors ----

export type MajorPair = [first: string | null, second: string | null];

// what the actions take: the picked ones, without the gaps. The action checks the names
export function pickedMajors(pair: MajorPair): UnionMajor[] {
    return pair.filter((m) => m !== null) as UnionMajor[];
}

// the second picker waits for a first major, and Undeclared never gets one
export function MajorFields({ value: [first, second], onChange, error }: {
    value: MajorPair; onChange: (v: MajorPair) => void; error?: string;
}) {
    const showSecond = second !== null || (first !== null && first !== "Undeclared");
    return (
        <>
            <MajorPicker
                id="major"
                label="Major"
                placeholder="Search majors"
                value={first}
                onChange={(v) => onChange([v, v === "Undeclared" ? null : second])}
                options={UNION_MAJORS.filter((m) => m !== second)}
                error={showSecond ? undefined : error}
            />
            {showSecond && (
                <MajorPicker
                    id="second-major"
                    label="Second major (optional)"
                    placeholder="Search majors"
                    value={second}
                    onChange={(v) => onChange([first, v])}
                    options={UNION_MAJORS.filter((m) => m !== first && m !== "Undeclared")}
                    error={error}
                />
            )}
        </>
    );
}

// type to narrow the list, or open it and scroll; the clear button empties it
function MajorPicker({ id, label, placeholder, value, onChange, options, error }: {
    id: string; label: string; placeholder: string; value: string | null; onChange: (v: string | null) => void; options: readonly string[]; error?: string;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={id} className={FORM_LABEL}>{label}</Label>
            <Combobox.Root items={options} value={value} onValueChange={(v) => onChange(v as string | null)} autoHighlight>
                <Combobox.InputGroup className="relative">
                    <Combobox.Input id={id} placeholder={placeholder} aria-invalid={!!error} className="field pr-16" />
                    <div className="absolute inset-y-0 right-2 flex items-center gap-0.5 text-muted-foreground">
                        <Combobox.Clear aria-label={`Clear ${label.toLowerCase()}`} className="flex size-7 items-center justify-center rounded-md transition hover:text-foreground">
                            <XIcon className="size-3.5" />
                        </Combobox.Clear>
                        <Combobox.Trigger aria-label={`Show ${label.toLowerCase()} list`} className="flex size-7 items-center justify-center rounded-md transition hover:text-foreground">
                            <ChevronDownIcon className="size-4" />
                        </Combobox.Trigger>
                    </div>
                </Combobox.InputGroup>
                <Combobox.Portal>
                    <Combobox.Positioner className="isolate z-50 outline-none" sideOffset={6}>
                        <Combobox.Popup className="w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) rounded-xl bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-black/[0.08] transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
                            <Combobox.Empty>
                                <p className="px-2.5 py-2 text-[14px] text-muted-foreground">No major matches that</p>
                            </Combobox.Empty>
                            <Combobox.List className="max-h-[min(18rem,var(--available-height))] overflow-y-auto overscroll-contain outline-0 data-empty:hidden">
                                {(item: string) => (
                                    <Combobox.Item
                                        key={item}
                                        value={item}
                                        className="relative flex cursor-pointer items-center rounded-lg py-2 pr-8 pl-2.5 text-[14px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                                    >
                                        <span className="min-w-0 flex-1">{item}</span>
                                        <Combobox.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                                            <CheckIcon className="size-4" />
                                        </Combobox.ItemIndicator>
                                    </Combobox.Item>
                                )}
                            </Combobox.List>
                        </Combobox.Popup>
                    </Combobox.Positioner>
                </Combobox.Portal>
            </Combobox.Root>
            {error && <p className="text-[13px] text-destructive">{error}</p>}
        </div>
    );
}
