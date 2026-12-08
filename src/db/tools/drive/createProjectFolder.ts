import { zCreateProjectInput, type CreateProjectInput } from "./types/createProjectInput";
import { performRequest } from "./performRequest";
import type { WriteRes } from "../types/writeRes";

export async function createProjectFolder(input: CreateProjectInput): Promise<WriteRes> {
    const parsedInput = zCreateProjectInput.safeParse(input);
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
