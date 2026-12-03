import { Suspense } from "react"
import type { Metadata } from "next"
import { PeopleView } from "@/components/hub/people"

export const metadata: Metadata = { title: "People" }

export default function PeoplePage() {
  return (
    <Suspense>
      <PeopleView />
    </Suspense>
  )
}
