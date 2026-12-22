import { PageContainer } from "@/components/hub/ui";

const BAR = "rounded bg-black/[0.06]";

// grey placeholders shaped like the profile: header, the four counts, the project list
export function ProfileSkeleton() {
    return (
        <PageContainer>
            <div className="mb-10 flex items-center gap-5">
                <span className="size-[76px] shrink-0 rounded-full bg-black/[0.06]" />
                <div className="min-w-0 flex-1 space-y-3">
                    <div className={`h-7 w-56 max-w-full ${BAR}`} />
                    <div className={`h-3.5 w-72 max-w-full ${BAR}`} />
                    <div className={`h-3.5 w-96 max-w-full ${BAR}`} />
                </div>
            </div>
            <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="surface space-y-3 px-5 pt-4 pb-5">
                        <div className={`h-3 w-24 ${BAR}`} />
                        <div className={`h-8 w-12 ${BAR}`} />
                    </div>
                ))}
            </div>
            <div className={`mb-3 h-4 w-20 ${BAR}`} />
            <div className="surface divide-y divide-black/[0.06]">
                {Array.from({ length: 3 }, (_, i) => (
                    <div key={i} className="flex items-center gap-6 px-5 py-4">
                        <div className="min-w-0 flex-1 space-y-2">
                            <div className={`h-3.5 ${BAR}`} style={{ width: `${55 - i * 8}%` }} />
                            <div className={`h-3 w-32 max-w-full ${BAR}`} />
                        </div>
                        <span className="h-5 w-20 rounded-full bg-black/[0.06]" />
                    </div>
                ))}
            </div>
        </PageContainer>
    );
}
