import { z } from 'zod';

export const zShareFileInput = z.object({
    action: z.literal('share'),
    issuedAt: z.number(),
    fileId: z.string(),
    scope: z.string(),
    emails: z.array(z.string()),
});

export type ShareFileInput = z.infer<typeof zShareFileInput>;
