import { z } from 'zod';

export const zUploadInput = z.object({
    folderId: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number(),
});

export type UploadInput = z.infer<typeof zUploadInput>;
