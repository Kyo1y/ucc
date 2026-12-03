import type { Metadata } from "next"
import { Suspense } from "react"
import { TrackLookup } from "@/components/site/forms"

export const metadata: Metadata = { title: "Track a request" }

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-24 pb-32 text-center">
      <p className="eyebrow reveal">Track</p>
      <h1 className="display reveal mt-3 !text-5xl">Where things stand.</h1>
      <p className="lede reveal mt-4">Enter the code from your confirmation. It works for partner requests and student applications.</p>
      <div className="reveal mt-10 text-left [animation-delay:120ms]">
        <Suspense>
          <TrackLookup />
        </Suspense>
      </div>
    </div>
  )
}
