import { Suspense } from "react"
import { SiteFooter, SiteNav } from "@/components/site-nav"
import { PathGuide, WelcomeChooser } from "@/components/site/welcome"

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteNav />
      <Suspense>
        <PathGuide />
      </Suspense>
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <WelcomeChooser />
    </>
  )
}
