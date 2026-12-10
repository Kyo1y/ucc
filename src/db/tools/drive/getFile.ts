import { zGetFileInput, type GetFileInput } from "./types/getFileInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function getFile(input: GetFileInput): Promise<WriteRes> {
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
    return await performRequest(parsedInput);
};
