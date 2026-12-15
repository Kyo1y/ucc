import { Suspense } from "react";
import { auth } from "@/auth";

async function CurrentUser() {
  const session = await auth();
  return <p>Signed in as {session?.user?.email}, (ID: {session?.user?.memberId})</p>;
}

export default function HubPage() {
  return (
    <main>
      <h1>Hub</h1>
      <Suspense fallback={null}>
        <CurrentUser />
      </Suspense>
    </main>
  );
}