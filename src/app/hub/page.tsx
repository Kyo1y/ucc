import { Suspense } from "react";
import { auth } from "@/auth";
import { PageContainer } from "@/components/hub/ui";

async function CurrentUser() {
  const session = await auth();
  return <p>Signed in as {session?.user?.email}, (ID: {session?.user?.memberId})</p>;
}

export default function HubPage() {
  return (
    <PageContainer>
      <h1>Hub</h1>
      <Suspense fallback={null}>
        <CurrentUser />
      </Suspense>
    </PageContainer>
  );
}