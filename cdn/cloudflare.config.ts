import { bindings, defineConfig } from "cf/config";

// The assets-only CDN Worker for everything the app downloads. cf bundles it through
// wrangler (wrangler.config.ts holds the asset source: ../.cdn-dist, written by
// stage.mjs), so the wrangler dependency stays for that and nothing else.
// Fonts are static assets and run no code; /audio/* and /recitations/* run
// worker.mjs first for byte ranges. See worker.mjs and stage.mjs for the limits.
export default defineConfig({
	worker: {
		name: "rafiq-cdn",
		compatibilityDate: "2026-11-01",
		entrypoint: "worker.mjs",
		workersDev: true,
		previewUrls: false,
		observability: {
			enabled: true,
		},
		assets: {
			notFoundHandling: "none",
			runWorkerFirst: [
				"/audio/*",
				"/recitations/*",
			],
		},
		env: {
			ASSETS: bindings.assets(),
		},
	},
});
