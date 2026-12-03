import type { Metadata } from "next"
import { PipelineView } from "@/components/hub/pipeline"

export const metadata: Metadata = { title: "Pipeline" }

export default function PipelinePage() {
  return <PipelineView />
}
