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
    rolldownOptions: {
      output: {
        // Route chunks are split by the lazy imports in src/routes.tsx. The course corpus
        // (lib/courses, lib/content, lib/data) is shared by several of those routes and landed
        // in one ~1 MB chunk; cap that group so no file crosses Vite's 500 kB warning.
        codeSplitting: {
          groups: [
            {
              // Own chunks, ahead of learner-data. lib/data.ts imports the outline, the sample
              // clock and then the course registry. Every course page pulls in
              // lib/courses/sample-page.ts, which reads `outline.course` and calls
              // `thisWeekLabel()` while that registry is still initializing (PR #501).
              // Inlining those modules into the data chunk leaves the bindings unset, and topic
              // routes throw "reading 'course'" or "is not a function". A chunk with no imports
              // of its own finishes before either read.
              name: "course-outline",
              test: /[\\/]data-model\.json$/,
              priority: 20,
            },
            {
              name: "sample-clock",
              test: /[\\/]lib[\\/](sample-time\.ts|platform[\\/]shift-dates\.ts)$/,
              priority: 20,
            },
            {
              name: "learner-data",
              test: /[\\/]lib[\\/](courses[\\/]|content\.ts|data\.ts)/,
              maxSize: 240 * 1024,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
