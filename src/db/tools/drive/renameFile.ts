// import { zRenameFileInput, type RenameFileInput } from "./types/renameFileInput";
// import { performRequest } from "./performRequest";
// import type { WriteRes } from "../types/writeRes";

// export async function renameFile(input: RenameFileInput): Promise<WriteRes> {
//     const parsedInput = zRenameFileInput.safeParse(input);
//     if (!parsedInput.success) {
//         console.error("Input Validation Failed", parsedInput.error.issues);
//         return {
//             ok: false,
//             res: {
//                 message: "Input Validation Failed",
//                 status: parsedInput.error,
//             }
//         };
//     };

//     const data = parsedInput.data;
//     return await performRequest(data);
// };
