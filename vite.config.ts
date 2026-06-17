// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Target Vercel (serverless) instead of the default Cloudflare Workers preset.
// Note: inside the Lovable sandbox the preset is forced to Cloudflare; this
// override only takes effect when you build outside Lovable (e.g. on Vercel CI).
// You can also set NITRO_PRESET=vercel in Vercel's environment variables.
export default defineConfig({
  nitro: {
    preset: "vercel",
  },
});
