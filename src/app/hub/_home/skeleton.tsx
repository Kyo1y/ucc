import { PageContainer } from "@/components/hub/ui";

const BAR = "rounded bg-black/[0.06]";

// grey placeholders while the home page loads. Who's looking isn't known yet,
// so it's a heading, a row of cards, then two lists side by side
export function HomeSkeleton() {
    return (
        <PageContainer>
            <div className="mb-10 space-y-3">
                <div className={`h-8 w-72 max-w-full ${BAR}`} />
                <div className={`h-3.5 w-56 max-w-full ${BAR}`} />
            </div>
            <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="surface space-y-3 px-5 pt-4 pb-5">
                        <div className={`h-3 w-20 ${BAR}`} />
                        <div className={`h-8 w-14 ${BAR}`} />
                        <div className={`h-3 w-28 max-w-full ${BAR}`} />
                    </div>
                ))}
            </div>
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                {[5, 4].map((rows, c) => (
                    <div key={c}>
                        <div className={`mb-3 h-4 w-28 ${BAR}`} />
                        <div className="surface divide-y divide-black/[0.06]">
                            {Array.from({ length: rows }, (_, i) => (
                                <div key={i} className="flex items-center gap-3 px-5 py-4">
                                    <span className="size-4 shrink-0 rounded-full bg-black/[0.06]" />
                                    <div className="min-w-0 flex-1 space-y-2">
                                        <div className={`h-3.5 ${BAR}`} style={{ width: `${70 - i * 9}%` }} />
                                        <div className={`h-3 w-40 max-w-full ${BAR}`} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </PageContainer>
    );
}
