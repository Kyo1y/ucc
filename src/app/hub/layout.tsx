import type { Metadata } from "next";
import { HubShell } from "@/components/hub/shell";

export const metadata: Metadata = { title: { default: "Hub", template: "%s · UCC Hub" }, robots: { index: false } };

export default function HubLayout({ children }: LayoutProps<"/hub">) {
    return <HubShell>{children}</HubShell>;
}
