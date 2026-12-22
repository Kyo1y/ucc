import { PageContainer, PageHeader } from "@/components/hub/ui";

const BAR = "rounded bg-black/[0.06]";

// grey placeholders shaped like the People page: search, filters, two columns of cards
export function PeopleSkeleton() {
    return (
        <PageContainer>
            <PageHeader title="People" />
            <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className="h-11 min-w-60 flex-1 rounded-xl bg-black/[0.06]" />
                <span className="h-9 w-[30rem] max-w-full rounded-full bg-black/[0.06]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="surface flex items-center gap-3.5 p-4">
                        <span className="size-11 shrink-0 rounded-full bg-black/[0.06]" />
                        <div className="min-w-0 flex-1 space-y-2">
                            <div className={`h-3.5 ${BAR}`} style={{ width: `${60 - (i % 4) * 8}%` }} />
                            <div className={`h-3 w-40 max-w-full ${BAR}`} />
                        </div>
                    </div>
                ))}
            </div>
        </PageContainer>
    );
}
