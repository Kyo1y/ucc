import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { designs } from "@/components/designs/list"

export const metadata: Metadata = { title: "Design directions", robots: { index: false } }

const swatches: Record<string, string[]> = {
  A: ["#fbfbfd", "#1d1d1f", "#7d1b32", "#a9823c"],
  B: ["#f4eee4", "#2a1a14", "#7d1b32", "#c9a46a"],
  C: ["#08080a", "#f5f5f7", "#b3263f", "#e2b86b"],
  D: ["#ffffff", "#7d1b32", "#ffd8a8", "#d6e4ff"],
}

export default function DesignsPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-20">
      <p className="eyebrow">For review</p>
      <h1 className="display mt-3 !text-5xl">Four directions for the UCC site.</h1>
      <p className="lede mt-4 max-w-2xl">
        Same content, four personalities. Each has its own take on the impact story. Flip between them with the pill at the bottom of every page.
      </p>
      <div className="mt-14 grid gap-5 sm:grid-cols-2">
        {designs.map((d) => (
          <Link key={d.key} href={d.href} className="surface group overflow-hidden transition hover:-translate-y-1 hover:shadow-xl">
            <div className="flex h-40">
              {swatches[d.key].map((c) => (
                <span key={c} className="flex-1 transition-[flex] duration-500 group-hover:first:flex-[2]" style={{ background: c }} />
              ))}
            </div>
            <div className="flex items-start justify-between gap-4 p-6">
              <div>
                <p className="text-[13px] text-muted-foreground">Design {d.key}</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">{d.name}</h2>
                <p className="mt-1 text-muted-foreground">{d.blurb}</p>
              </div>
              <ArrowUpRight className="size-5 shrink-0 text-muted-foreground transition group-hover:text-primary" />
            </div>
          </Link>
        ))}
      </div>
    </main>
  )
}
