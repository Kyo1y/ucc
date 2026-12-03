import type { Metadata } from "next"
import { Bento } from "@/components/designs/bento"

export const metadata: Metadata = { title: "Design D · Bento", robots: { index: false } }

export default function BentoPage() {
  return <Bento />
}
