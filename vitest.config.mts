import { defineConfig } from "vitest/config";
import tsconfigpaths from "vite-tsconfig-paths";
import { fileURLToPath } from "url";

export default defineConfig({
    plugins: [tsconfigpaths()],
    resolve: {
        alias: {
            "server-only": fileURLToPath(new URL("./src/test/empty.ts", import.meta.url))
        }
    },
    test: {
        environment: "node",
        include: ["src/**/*.test.ts"],
        restoreMocks: true,
    },
})