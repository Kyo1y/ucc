import { zUpdatePermissionsInput, type UpdatePermissionsInput } from "./types/updatePermissionsInput";
import { performRequest } from "./performRequest";
import type { DriveResponse, DriveResultMap } from "./types/driveResponse";

export async function updateUserPermissions(input: UpdatePermissionsInput): Promise<DriveResponse<DriveResultMap["updatePermissions"]>> {
    const parsedInput = zUpdatePermissionsInput.safeParse(input);
    if (!parsedInput.success) {
        console.error("Input Validation Failed", parsedInput.error.issues);
        return {
            ok: false,
            res: {
                message: "Input Validation Failed",
                status: parsedInput.error,
            }
        };
    };

    return await performRequest("updatePermissions", parsedInput.data);
};
