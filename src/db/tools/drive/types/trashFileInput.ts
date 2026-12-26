import { z } from 'zod';

export const zTrashFileInput = z.object({
    fileId: z.string(),
});

export type TrashFileInput = z.infer<typeof zTrashFileInput>;
