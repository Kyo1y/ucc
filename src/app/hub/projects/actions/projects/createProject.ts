"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { authorize } from "@/lib/auth";
import { setupProject } from "@/db/tools/projects/setupProject";

const zCreateProjectForm = z.object({
    clientId: z.uuid("Pick a client"),
    name: z.string().trim().min(1, "Name is required"),
    // an empty textarea means no description
    description: z.string().trim().transform((s) => s || null),
    termId: z.string().trim()
        .min(1, "Term is required")
        .regex(/^(FA|WI|SP|SU)[0-9]{2}$/, "Term must look like FA26"),
});

type CreateProjectField = keyof z.input<typeof zCreateProjectForm>;
type FieldErrors = Partial<Record<CreateProjectField, string[]>>;
type CreateProjectValues = Record<CreateProjectField, string>;

export type CreateProjectState =
    | { ok: true; res: { projectId: string } }
    | { 
        ok: false; 
        res: "unauthorized" | "client_not_found" | FieldErrors; 
        values: CreateProjectValues 
      }
    | null;

export async function createProjectAction(
    _prev: CreateProjectState,
    formData: FormData,
): Promise<CreateProjectState> {
    function value(name: CreateProjectField) {
        const entry = formData.get(name);
        return typeof entry === "string" ? entry : "";
    }

    const values = {
        clientId: value("clientId"),
        name: value("name"),
        description: value("description"),
        termId: value("termId"),
    };

    if (!(await authorize("project:create"))) {
        return { ok: false, res: "unauthorized", values };
    }

    const parsed = zCreateProjectForm.safeParse(values);
    if (!parsed.success) {
        return { ok: false, res: z.flattenError(parsed.error).fieldErrors, values };
    }
    // project, term binding and empty draft SOW are saved in one transaction
    const created = await setupProject(parsed.data);
    if (!created.ok) {
        // the only expected failure is a client that doesn't exist
        return { ok: false, res: "client_not_found", values };
    }
    const projectId: string = created.res.id;

    // listActiveProjects is cached under this tag
    updateTag("projects");

    return { ok: true, res: { projectId } };
}
