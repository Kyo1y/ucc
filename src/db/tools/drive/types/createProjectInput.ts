import { z } from 'zod';

export const zCreateProjectInput = z.object({
    action: z.literal('createProjectFolder'),
    issuedAt: z.number(),
    projectId: z.string(),
    projectName: z.string(),
});

export type CreateProjectInput = z.infer<typeof zCreateProjectInput>;
