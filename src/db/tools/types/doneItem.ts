import { z } from "zod";

// one finished task or deliverable, copied into a check-in when it's sent,
// so renaming or deleting it later doesn't change the report
export const zDoneItem = z.object({
    kind: z.enum(["task", "deliverable"]),
    id: z.string(),
    title: z.string(),
    completedAt: z.string(), // ISO timestamp
});

export type DoneItem = z.infer<typeof zDoneItem>;
