import type { Metadata } from "next"
import { CheckInView } from "@/components/hub/check-in"

export const metadata: Metadata = { title: "Weekly check-in" }

export default function CheckInPage() {
  return <CheckInView />
}
