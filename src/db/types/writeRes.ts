import { z } from 'zod';

export const zWriteRes = z.object({
    ok: z.boolean(),
    res: z.any(),
});

export type WriteRes = z.infer<typeof zWriteRes>;