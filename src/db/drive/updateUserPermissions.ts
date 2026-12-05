import { zUpdatePermissionsInput, type UpdatePermissionsInput } from "./types/updatePermissionsInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function updateUserPermissions(input: UpdatePermissionsInput): Promise<WriteRes> {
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
    return await performRequest(parsedInput);
};
