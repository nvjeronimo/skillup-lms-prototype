import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * The prototype on the development team's stack (13 Nov 2026): Vite + React 19 + React Router,
 * like their learning-demo MFE. Module Federation is left out: it is deployment plumbing and
 * changes no page code.
 *
 * `NEXT_PUBLIC_` stays an allowed env prefix for now so the Vercel variable that holds the
 * sample video (NEXT_PUBLIC_SAMPLE_VIDEO_SRC) keeps working without a dashboard change.
 */
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  server: { port: 3000 },
  preview: { port: 3000 },
  build: {
    // The learner-data chunk is ~1.1 MB (336 kB gzip) and stays one file, see below.
    chunkSizeWarningLimit: 1300,
    rolldownOptions: {
      output: {
        // Route chunks are split by the lazy imports in src/routes.tsx. The course corpus
        // (lib/courses, lib/content, lib/data) is shared by several of those routes and goes in
        // one chunk. Do not cap it with maxSize: the split chunks import each other in a cycle,
        // and a module that reads another at load time gets undefined. On 10 Dec 2026 that left
        // every production page blank ("reading 'course'" in lib/courses/sample-page.ts).
        codeSplitting: {
          groups: [
            {
              name: "learner-data",
              test: /[\\/]lib[\\/](courses[\\/]|content\.ts|data\.ts|data-model\.json)/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
