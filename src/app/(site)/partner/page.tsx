import type { Metadata } from "next"
import { PartnerForm } from "@/components/site/forms"

export const metadata: Metadata = { title: "Partner with us", description: "Request free consulting from Union College students." }

const faqs = [
  { q: "What does it cost?", a: "Nothing. UCC is a student organization and all work is pro bono." },
  { q: "What kinds of projects fit?", a: "Finance and operations, marketing and communications, data and tools, research, and process design. We avoid anything that needs access to sensitive personal data." },
  { q: "How much of my time does it take?", a: "A kickoff, a short check-in every week or two, and a final presentation. Your project manager handles the rest." },
  { q: "What happens next?", a: "Our community outreach team replies within a week to set up a scoping call. If it’s a fit, we send a Statement of Work for you to review." },
]

export default function PartnerPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-16 px-5 pt-20 pb-24 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="eyebrow reveal">Partner with us</p>
        <h1 className="display reveal mt-3 !text-5xl">Bring us a problem.</h1>
        <p className="lede reveal mt-5">A team of Union students, a project manager and an alumni mentor, working on what matters to you for a full term. Free.</p>
        <dl className="reveal mt-12 space-y-7">
          {faqs.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 leading-relaxed text-muted-foreground">{f.a}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="reveal surface h-fit p-6 sm:p-10 [animation-delay:120ms]">
        <PartnerForm />
      </div>
    </div>
  )
}
