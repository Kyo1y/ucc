import { zShareFileInput, type ShareFileInput } from "./types/shareFileInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function shareFile(input: ShareFileInput): Promise<WriteRes> {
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
    return await performRequest(parsedInput);
};
