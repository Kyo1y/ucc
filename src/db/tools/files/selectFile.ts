import { db } from "@/db";
import { files } from "../../schema";
import { eq } from "drizzle-orm";

type SelectFileInput = Pick<typeof files.$inferSelect, "id">;

export async function selectFile(input: SelectFileInput) {
    try {
        const [file] = await db.select().from(files).where(eq(files.id, input.id));
        // if file doesn't exist
        if (!file)
            return {
                ok: false as const,
                res: "file_not_found" as const
            };
        return { ok: true as const, res: file };
    } catch (e) {
        // unexpected
        console.error("Selecting File Failed", e);
        throw e;
    }
}
