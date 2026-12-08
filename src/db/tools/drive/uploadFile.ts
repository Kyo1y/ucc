import { zUploadInput, type UploadInput } from "./types/fileUploadInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function createUploadUrl(input: UploadInput): Promise<WriteRes> {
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
    return await performRequest(parsedInput);
};

