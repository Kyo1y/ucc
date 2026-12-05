import { zTrashFileInput, type TrashFileInput } from "./types/trashFileInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function trashFile(input: TrashFileInput): Promise<WriteRes> {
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
    return await performRequest(parsedInput);
};
