import { z } from 'zod';

export const zTrashFileInput = z.object({
    action: z.literal('trash'),
    issuedAt: z.number(),
    fileId: z.string(),
});

export type TrashFileInput = z.infer<typeof zTrashFileInput>;
