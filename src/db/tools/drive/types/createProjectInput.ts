import { z } from 'zod';

export const zCreateProjectInput = z.object({
    projectId: z.string(),
    projectName: z.string(),
});

export type CreateProjectInput = z.infer<typeof zCreateProjectInput>;
