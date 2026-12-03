import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Toaster } from "sonner"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  title: {
    default: "Union Consulting Collaborative",
    template: "%s · Union Consulting Collaborative",
  },
  description:
    "Union College students solving real problems for local non-profits and small businesses. Pro bono consulting, real experience.",
}

export const viewport: Viewport = {
  themeColor: "#fbfbfd",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{
            className: "!rounded-2xl !border-black/5 !shadow-lg !text-[14px]",
          }}
        />
      </body>
    </html>
  )
}
