import type { Metadata } from "next"
import { Night } from "@/components/designs/night"

export const metadata: Metadata = { title: "Design C · Night", robots: { index: false } }

export default function NightPage() {
  return <Night />
}
