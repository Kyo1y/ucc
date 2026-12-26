import { zShareFileInput, type ShareFileInput } from "./types/shareFileInput";
import { performRequest } from "./performRequest";
import { DriveResponse, DriveResultMap } from "./types/driveResponse";

export async function shareFile(input: ShareFileInput): Promise<DriveResponse<DriveResultMap["share"]>> {
    const parsedInput = zShareFileInput.safeParse(input);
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

    return await performRequest("share", parsedInput.data);
};
