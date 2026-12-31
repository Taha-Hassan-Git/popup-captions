'use strict'
const { previewWorkerName, PRODUCTION_NAME } = require('./preview-name.js')

/**
 * Works out which party server a build should talk to.
 *
 * The host is baked into the client bundle at build time, so a deployed build
 * cannot pick one at runtime — it is decided here, from the branch, matching the
 * Worker that `preview-party.yml` deploys for the same branch.
 *
 * Deployed builds always derive their host rather than accepting one. Every way
 * of getting this wrong ends in a host that looks plausible and is silently
 * wrong — a preview quietly writing into production's rooms — so a deployed
 * build that cannot work out where it belongs fails instead of guessing.
 *
 * @param {Record<string, string | undefined>} [env] the build environment
 * @param {{ warn?: (message: string) => void }} [options]
 * @returns {string} the host the client bundle should connect to; empty for a
 *   local build, which reaches wrangler through the dev server's /parties proxy
 */
function resolvePartyHost(env = process.env, { warn = console.warn } = {}) {
	// Local builds keep the escape hatch, e.g. to try a deployed Worker locally.
	if (!env.VERCEL) return env.NEXT_PUBLIC_PARTYKIT_HOST || ''

	if (env.NEXT_PUBLIC_PARTYKIT_HOST) {
		warn(
			'[party-host] Ignoring NEXT_PUBLIC_PARTYKIT_HOST on a deployed build. It ' +
				'predates per-branch party servers, and honouring it would point this ' +
				'build at whichever server it names — for a preview, usually production. ' +
				'Remove it from the Vercel project settings.'
		)
	}

	const subdomain = env.WORKERS_SUBDOMAIN
	if (!subdomain) {
		throw new Error(
			'[party-host] WORKERS_SUBDOMAIN is unset, so this build cannot work out ' +
				'which party server to use. Set it on the Vercel project (Production and ' +
				'Preview both) to your workers.dev subdomain — the `<subdomain>` in ' +
				`https://${PRODUCTION_NAME}.<subdomain>.workers.dev.`
		)
	}

	if (env.VERCEL_ENV !== 'preview') return `${PRODUCTION_NAME}.${subdomain}.workers.dev`

	const branch = env.VERCEL_GIT_COMMIT_REF
	if (!branch) {
		throw new Error(
			'[party-host] VERCEL_ENV is "preview" but VERCEL_GIT_COMMIT_REF is unset, ' +
				'so the preview party server cannot be identified. Refusing to fall back ' +
				'to production.'
		)
	}

	return `${previewWorkerName(branch)}.${subdomain}.workers.dev`
}

module.exports = { resolvePartyHost }
