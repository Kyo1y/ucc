import { z } from 'zod';

export const zRenameFileInput = z.object({
    action: z.literal('rename'),
    issuedAt: z.number(),
    fileId: z.string(),
    name: z.string(),
});

export type RenameFileInput = z.infer<typeof zRenameFileInput>;
