"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react"
import { designs } from "./list"


/** Floating pill for flipping between design directions. */
export function DesignSwitcher({ dark }: { dark?: boolean }) {
  const path = usePathname()
  const i = Math.max(0, designs.findIndex((d) => d.href === path))
  const prev = designs[(i + designs.length - 1) % designs.length]
  const next = designs[(i + 1) % designs.length]
  return (
    <div
      className={`fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-1 rounded-full p-1 text-[13px] shadow-2xl ring-1 backdrop-blur-xl ${
        dark ? "bg-white/10 text-white ring-white/15" : "bg-white/80 text-black ring-black/10"
      }`}
    >
      <Link href={prev.href} aria-label={`Previous: ${prev.name}`} className="rounded-full p-2 hover:bg-black/10">
        <ChevronLeft className="size-4" />
      </Link>
      <Link href="/designs" className="flex items-center gap-2 rounded-full px-3 py-1.5 font-medium hover:bg-black/10">
        <LayoutGrid className="size-3.5" />
        Design {designs[i].key} · {designs[i].name}
      </Link>
      <Link href={next.href} aria-label={`Next: ${next.name}`} className="rounded-full p-2 hover:bg-black/10">
        <ChevronRight className="size-4" />
      </Link>
    </div>
  )
}
