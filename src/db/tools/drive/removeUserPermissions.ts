import { zRemovePermissionsInput, type RemovePermissionsInput } from "./types/removePermissionsInput";
import { performRequest } from "./performRequest";
import { DriveResponse, DriveResultMap } from "./types/driveResponse";

export async function removeUserPermissions(input: RemovePermissionsInput): Promise<DriveResponse<DriveResultMap["removePermissions"]>> {
    const parsedInput = zRemovePermissionsInput.safeParse(input);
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

    return await performRequest("removePermissions", parsedInput.data);
};
