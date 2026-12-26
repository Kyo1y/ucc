import { zGetFileInput, GetFileInput } from "./types/getFileInput";
import { performRequest } from "./performRequest";
import { DriveResponse, DriveResultMap } from "./types/driveResponse";


export async function getFile(input: GetFileInput): Promise<DriveResponse<DriveResultMap["getFile"]>> {
    const parsedInput = zGetFileInput.safeParse(input);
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

    return await performRequest("getFile", parsedInput.data);
};
