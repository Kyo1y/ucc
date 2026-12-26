"use client";

import { useState, useTransition } from "react";
import {
    ClassYearField, FieldError, FORM_LABEL, MajorFields, PhoneField, pickedMajors, type MajorPair,
} from "@/components/hub/profile-fields";
import { FIELD, PrimaryButton } from "@/components/hub/ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fieldError } from "@/domain/profileErrors";
import { saveDetailsAction } from "./actions/saveDetails";

export type Details = { name: string; majors: MajorPair; classYear: string; phone: string };
type Errors = Partial<Record<keyof Details | "form", string>>;

const ERRORS = {
    unauthorized: "You've been signed out. Reload the page to sign in again.",
    member_not_found: "Your profile couldn't be found. Try reloading the page.",
} as const;

// step 1. The name lives in the parent because the headline greets them by it
// busy and error: what happens after saving, when this is the only step
export function DetailsForm({ initial, email, name, onName, submitLabel, onSaved, busy, error }: {
    initial: Details; email: string; name: string; onName: (v: string) => void;
    submitLabel: string; onSaved: () => void; busy: boolean; error: string | null;
}) {
    const [majors, setMajors] = useState(initial.majors);
    const [classYear, setClassYear] = useState(initial.classYear);
    const [phone, setPhone] = useState(initial.phone);
    const [errors, setErrors] = useState<Errors>({});
    const [pending, startTransition] = useTransition();
    const clear = (field: keyof Errors) => setErrors((er) => ({ ...er, [field]: undefined }));

    function submit(e: React.FormEvent) {
        e.preventDefault();
        startTransition(async () => {
            // the raw fields go to the action, which checks them
            const result = await saveDetailsAction({ name, phone, majors: pickedMajors(majors), classYear });
            if (result.ok) {
                onSaved();
                return;
            }
            if (typeof result.res === "string") {
                setErrors({ form: ERRORS[result.res] });
                return;
            }
            const res = result.res;
            setErrors({
                name: fieldError(res.name), phone: fieldError(res.phone),
                majors: fieldError(res.majors), classYear: fieldError(res.classYear),
            });
        });
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-8">
            <div className="reveal my-auto flex flex-col gap-[18px]">
                <div className="mb-1.5">
                    <h2 className="text-[22px] font-semibold tracking-tight">Your details</h2>
                    <p className="mt-1 text-[14px] break-words text-muted-foreground">Signed in as {email}</p>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="name" className={FORM_LABEL}>Name</Label>
                    <Input
                        id="name"
                        autoComplete="name"
                        className={FIELD}
                        value={name}
                        onChange={(e) => {
                            onName(e.target.value);
                            clear("name");
                        }}
                        aria-invalid={!!errors.name}
                        aria-describedby={errors.name ? "name-error" : undefined}
                    />
                    <FieldError id="name-error">{errors.name}</FieldError>
                </div>
                <MajorFields value={majors} onChange={(v) => { setMajors(v); clear("majors"); }} error={errors.majors} />
                <div className="grid items-start gap-x-3.5 gap-y-[18px] sm:grid-cols-2">
                    <ClassYearField value={classYear} onChange={(v) => { setClassYear(v); clear("classYear"); }} error={errors.classYear} />
                    <PhoneField value={phone} onChange={(v) => { setPhone(v); clear("phone"); }} error={errors.phone} />
                </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3">
                {(errors.form ?? error) && <p role="alert" className="mr-auto text-[13px] text-destructive">{errors.form ?? error}</p>}
                <PrimaryButton type="submit" disabled={pending || busy} className="h-11">{pending ? "Saving…" : busy ? "Opening…" : submitLabel}</PrimaryButton>
            </div>
        </form>
    );
}
