import { zTrashFileInput, type TrashFileInput } from "./types/trashFileInput";
import { performRequest } from "./performRequest";
import type { DriveResponse, DriveResultMap } from "./types/driveResponse";

export async function trashFile(input: TrashFileInput): Promise<DriveResponse<DriveResultMap["trash"]>> {
    const parsedInput = zTrashFileInput.safeParse(input);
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
    return await performRequest("trash", parsedInput.data);
};
