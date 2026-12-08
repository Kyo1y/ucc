import { z } from 'zod';

export const zUpdatePermissionsInput = z.object({
    action: z.literal('updatePermissions'),
    issuedAt: z.number(),
    fileId: z.string(),
    scope: z.string(),
    emailPermissionPairs: z.array(z.object({
        email: z.string(),
        permissionId: z.string(),
    })),
});

export type UpdatePermissionsInput = z.infer<typeof zUpdatePermissionsInput>;
