import { z } from 'zod';

export const zRemovePermissionsInput = z.object({
    action: z.literal('removePermissions'),
    issuedAt: z.number(),
    fileId: z.string(),
    emailPermissionPairs: z.array(z.object({
        email: z.string(),
        permissionId: z.string(),
    })),
});

export type RemovePermissionsInput = z.infer<typeof zRemovePermissionsInput>;
