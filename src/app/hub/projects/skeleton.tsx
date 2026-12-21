import { PageContainer, PageHeader } from "@/components/hub/ui";

// grey placeholders shaped like the projects list, shown while it loads. Who's
// looking isn't known yet, so the rows suit both the e-board table and the panels

const BAR = "rounded bg-black/[0.06]";

// rows like the table's: name and client, a pill, a progress bar, a face
function Rows({ count }: { count: number }) {
    return (
        <div className="surface divide-y divide-black/[0.06]">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="flex items-center gap-6 px-5 py-4">
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className={`h-3.5 ${BAR}`} style={{ width: `${55 - i * 8}%` }} />
                        <div className={`h-3 w-32 max-w-full ${BAR}`} />
                    </div>
                    <span className="hidden h-5 w-20 rounded-full bg-black/[0.06] sm:block" />
                    <span className="hidden h-1.5 w-40 rounded-full bg-black/[0.06] md:block" />
                    <span className="size-5 shrink-0 rounded-full bg-black/[0.06]" />
                </div>
            ))}
        </div>
    );
}

export function ProjectsSkeleton() {
    return (
        <PageContainer>
            <PageHeader title="Projects" />
            <div role="status" className="animate-pulse">
                <span className="sr-only">Loading projects…</span>
                <div aria-hidden>
                    <div className={`mb-3 h-3.5 w-20 ${BAR}`} />
                    <Rows count={4} />
                    <div className={`mt-10 mb-3 h-3.5 w-16 ${BAR}`} />
                    <Rows count={2} />
                </div>
            </div>
        </PageContainer>
    );
}
