import type { Metadata } from "next"
import { LearnView } from "@/components/hub/learn"

export const metadata: Metadata = { title: "Learn" }

export default function LearnPage() {
  return <LearnView />
}
