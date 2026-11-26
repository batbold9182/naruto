import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{shared,handtracking,server,database,frontend}/src/**/*.test.ts"],
    environment: "node",
  },
});
