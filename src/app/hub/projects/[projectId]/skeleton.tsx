// grey placeholders shaped like the SOW editor's grid, shown while it loads

const BAR = "rounded bg-black/[0.06]";

// one cell: a title row and a few lines
function CellSkeleton({ lines, className }: { lines: number; className?: string }) {
    return (
        <div className={`bg-card p-5 ${className ?? ""}`}>
            <div className="mb-4 flex items-center gap-2">
                <span className="size-[22px] rounded-md bg-black/[0.06]" />
                <span className={`h-3 w-24 ${BAR}`} />
            </div>
            <div className="space-y-2.5">
                {Array.from({ length: lines }, (_, i) => (
                    <div key={i} className={`h-3.5 ${BAR}`} style={{ width: `${85 - i * 12}%` }} />
                ))}
            </div>
        </div>
    );
}

export function SowSkeleton() {
    return (
        // same grid as the editor: hairlines between cells, people on the right on wide screens
        <div role="status" className="grid min-h-(--hub-viewport-height) animate-pulse gap-px bg-black/[0.06] lg:grid-cols-[minmax(0,1fr)_18.5rem]">
            <span className="sr-only">Loading SOW…</span>
            <div aria-hidden className="grid gap-px md:grid-cols-2">
                <div className="bg-card p-5 md:col-span-2">
                    <div className={`mb-3 h-3 w-48 ${BAR}`} />
                    <div className="h-8 w-72 max-w-full rounded-lg bg-black/[0.08]" />
                    <div className={`mt-3 h-3.5 w-40 ${BAR}`} />
                </div>
                <CellSkeleton lines={4} />
                <CellSkeleton lines={3} />
                <CellSkeleton lines={7} className="md:col-span-2" />
                <CellSkeleton lines={3} />
                <CellSkeleton lines={4} />
            </div>
            <div aria-hidden className="hidden bg-card lg:block">
                <CellSkeleton lines={3} />
                <CellSkeleton lines={5} />
                <CellSkeleton lines={4} />
            </div>
        </div>
    );
}

export function OngoingSkeleton() {
    return (
        <div role="status" className="min-h-(--hub-viewport-height) animate-pulse space-y-px bg-black/[0.06]">
            <span className="sr-only">Loading project…</span>
            <div className="bg-card p-5">
                <div className={`mb-3 h-3 w-24 ${BAR}`} />
                <div className={`h-8 w-72 max-w-full ${BAR}`} />
                <div className={`mt-3 h-4 w-40 ${BAR}`} />
            </div>
            <div className="min-h-[calc(70dvh/var(--hub-scale))] bg-card p-5">
                <div className={`mb-8 h-9 w-80 max-w-full rounded-full ${BAR}`} />
                {[45, 70, 35, 60].map((width) => (
                    <div key={width} className="mb-6">
                        <div className={`mb-2 h-3 w-24 ${BAR}`} />
                        <div className={`h-6 rounded-full ${BAR}`} style={{ width: `${width}%` }} />
                    </div>
                ))}
            </div>
        </div>
    );
}
