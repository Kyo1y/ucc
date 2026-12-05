import { zRemovePermissionsInput, type RemovePermissionsInput } from "./types/removePermissionsInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function removeUserPermissions(input: RemovePermissionsInput): Promise<WriteRes> {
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
    return await performRequest(parsedInput);
};
