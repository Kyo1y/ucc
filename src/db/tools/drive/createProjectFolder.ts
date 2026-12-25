import { zCreateProjectInput, type CreateProjectInput } from "./types/createProjectInput";
import { performRequest } from "./performRequest";
import { DriveResponse, DriveResultMap } from "./types/driveResponse";

export async function createProjectFolder(input: CreateProjectInput): Promise<DriveResponse<DriveResultMap["createProjectFolder"]>> {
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

    return await performRequest("createProjectFolder", parsedInput.data);
};
