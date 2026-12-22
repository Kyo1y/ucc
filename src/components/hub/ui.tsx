import Link from "next/link";
import { cn } from "@/lib/utils";

// the design's grey input look, as overrides on the shadcn Input / Textarea / SelectTrigger
// (cn merges the conflicting classes). SelectTrigger also needs data-[size=default]:h-11
export const FIELD = "h-11 rounded-xl border-transparent bg-secondary px-3.5 text-[15px] md:text-[15px] focus-visible:bg-white";

// small uppercase label for a group inside a card
export const LABEL = "text-[12px] font-medium tracking-wide text-muted-foreground uppercase";

// the usual page column: centered, capped width, padded from the edges
export function PageContainer({ children }: { children: React.ReactNode }) {
    return <div className="mx-auto w-full max-w-6xl px-5 pt-8 pb-16 md:px-10 md:pt-12">{children}</div>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
    return (
        <div className="reveal mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
                <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
                {subtitle && <p className="mt-1 text-[15px] text-muted-foreground">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

export function PrimaryButton({ className, ...props }: React.ComponentProps<"button">) {
    return (
        <button
            {...props}
            className={cn(
                "inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-[14px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40",
                className,
            )}
        />
    );
}

export function Empty({ children }: { children: React.ReactNode }) {
    return <p className="surface px-5 py-8 text-center text-[14px] text-muted-foreground">{children}</p>;
}

// a person's name or face that opens their profile; plain text when there's no one to
// link to (a removed member, a free-text advisor). Raised above a row's stretched link
export function ProfileLink({ id, className, children, title }: {
    id: string | null | undefined; className?: string; children: React.ReactNode; title?: string;
}) {
    if (!id) return <span className={className} title={title}>{children}</span>;
    return (
        <Link
            href={`/hub/members/${id}`}
            title={title}
            className={cn("relative z-10 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary", className)}
        >
            {children}
        </Link>
    );
}
