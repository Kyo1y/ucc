import { db } from "@/db";
import { files } from "../../schema";
import { eq } from "drizzle-orm";
import type { WriteRes } from "../types/writeRes";

type UpdateFileNameInput = Pick<typeof files.$inferSelect, "id" | "name">;

export async function updateFileName(input: UpdateFileNameInput): Promise<WriteRes> {
    const [file] = await db.update(files)
        .set({ name: input.name })
        .where(eq(files.id, input.id))
        .returning();
    // if file doesn't exist
    if (!file)
        return {
            ok: false as const,
            res: "file_not_found" as const
        };
    return { ok: true as const, res: file };
}
