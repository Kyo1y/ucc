import type { db } from "@/db";

// the transaction db.transaction(async (tx) => ...) passes to its callback
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
// what a tool runs its queries on: db by default, or a caller's tx to share one transaction
export type Executor = typeof db | Tx;
