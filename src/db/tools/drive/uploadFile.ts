import { zUploadInput, type UploadInput } from "./types/fileUploadInput";
import { performRequest } from "./performRequest";
import type { DriveResponse, DriveResultMap } from "./types/driveResponse";

export async function createUploadUrl(input: UploadInput): Promise<DriveResponse<DriveResultMap["upload"]>> {
    const parsedInput = zUploadInput.safeParse(input);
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

    return await performRequest("upload", parsedInput.data);
};

