import type { Metadata } from "next"
import { Suspense } from "react"
import { JoinForm } from "@/components/site/forms"

export const metadata: Metadata = { title: "Join", description: "Apply to the Union Consulting Collaborative." }

const roles = [
  { t: "Analyst", d: "Do the work: research, models, designs, decks. Most members start here." },
  { t: "Project Manager", d: "Run a team and own the client relationship. Open to returning members." },
  { t: "E-Board", d: "Run the club: outreach, events, operations, and consulting standards." },
]

export default function JoinPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-16 px-5 pt-20 pb-24 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="eyebrow reveal">Join UCC</p>
        <h1 className="display reveal mt-3 !text-5xl">Do real work this term.</h1>
        <p className="lede reveal mt-5">Any Union student can join. No consulting experience needed: we train you, pair you with a team, and give you a mentor.</p>
        <ul className="reveal mt-12 space-y-6">
          {roles.map((r) => (
            <li key={r.t}>
              <p className="font-semibold">{r.t}</p>
              <p className="mt-1 leading-relaxed text-muted-foreground">{r.d}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="reveal surface h-fit p-6 sm:p-10 [animation-delay:120ms]">
        <Suspense>
          <JoinForm />
        </Suspense>
      </div>
    </div>
  )
}
