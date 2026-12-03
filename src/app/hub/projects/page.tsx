import { Suspense } from "react"
import type { Metadata } from "next"
import { ProjectsView } from "@/components/hub/projects"

export const metadata: Metadata = { title: "Projects" }

export default function ProjectsPage() {
  return (
    <Suspense>
      <ProjectsView />
    </Suspense>
  )
}
