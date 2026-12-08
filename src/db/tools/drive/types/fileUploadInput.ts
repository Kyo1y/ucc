import { z } from 'zod';

export const zUploadInput = z.object({
    action: z.literal('upload'),
    issuedAt: z.number(),
    folderId: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number(),
});

export type UploadInput = z.infer<typeof zUploadInput>;
