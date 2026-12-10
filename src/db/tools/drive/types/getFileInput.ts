import { z } from 'zod';

export const zGetFileInput = z.object({
    action: z.literal('getFile'),
    issuedAt: z.number(),
    fileId: z.string(),
});

export type GetFileInput = z.infer<typeof zGetFileInput>;
