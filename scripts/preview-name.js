'use strict'
const { createHash } = require('node:crypto')

/**
 * Names the Worker that serves a branch's preview party server.
 *
 * The Next build and the deploy workflow both have to arrive at the same name
 * without talking to each other — the frontend is built by Vercel and the
 * Worker is deployed by GitHub Actions — so it is derived from the branch here,
 * in the one place both of them call.
 *
 * A separate Worker name means a separate Durable Object namespace, so a
 * preview's rooms are genuinely its own rather than production's.
 */

/** Cloudflare Worker names: lowercase alphanumerics and hyphens, 63 chars. */
const MAX_NAME_LENGTH = 63
const PRODUCTION_NAME = 'popup'
const PREFIX = `${PRODUCTION_NAME}-`
const DIGEST_LENGTH = 7

function slugify(branch) {
	return branch
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
}

/**
 * @param {string} branch git branch name, e.g. `claude/modest-dirac-loy7t4`
 * @returns {string} the Worker name, e.g. `popup-claude-modest-dirac-loy7t4`
 */
function previewWorkerName(branch) {
	if (typeof branch !== 'string' || branch.trim() === '') {
		throw new Error('A branch name is required to name a preview Worker')
	}

	const slug = slugify(branch)
	if (slug === '') throw new Error(`Branch "${branch}" has no usable characters for a Worker name`)

	const budget = MAX_NAME_LENGTH - PREFIX.length
	if (slug.length <= budget) return `${PREFIX}${slug}`

	// Truncating alone would let two long branches land on one Worker, and so on
	// one set of rooms. A digest of the full name keeps them apart.
	const digest = createHash('sha256').update(branch).digest('hex').slice(0, DIGEST_LENGTH)
	const head = slug.slice(0, budget - DIGEST_LENGTH - 1).replace(/-+$/, '')
	return `${PREFIX}${head}-${digest}`
}

module.exports = { previewWorkerName, PRODUCTION_NAME, MAX_NAME_LENGTH }

// `node scripts/preview-name.js <branch>` — used by the deploy workflow.
if (require.main === module) {
	try {
		process.stdout.write(previewWorkerName(process.argv[2]) + '\n')
	} catch (error) {
		process.stderr.write(`${error.message}\n`)
		process.exit(1)
	}
}
