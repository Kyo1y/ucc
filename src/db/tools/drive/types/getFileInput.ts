import { z } from 'zod';

export const zGetFileInput = z.object({
    fileId: z.string(),
});

export type GetFileInput = z.infer<typeof zGetFileInput>;
