import { describe, expect, it } from '@jest/globals'
import { MAX_NAME_LENGTH, PRODUCTION_NAME, previewWorkerName } from '../scripts/preview-name'

const LONG_BRANCH = 'feat/a-really-quite-extraordinarily-long-branch-name-that-will-not-fit-at-all'

describe('previewWorkerName', () => {
	it('derives a readable name from a branch', () => {
		expect(previewWorkerName('claude/game-challenge-design-to8ozy')).toBe(
			'popup-claude-game-challenge-design-to8ozy'
		)
	})

	it('is deterministic, because the build and the deploy compute it separately', () => {
		expect(previewWorkerName(LONG_BRANCH)).toBe(previewWorkerName(LONG_BRANCH))
	})

	it.each([
		['slashes', 'feat/thing', 'popup-feat-thing'],
		['capitals', 'Feat/Thing', 'popup-feat-thing'],
		['underscores and dots', 'feat_thing.v2', 'popup-feat-thing-v2'],
		['runs of punctuation', 'feat///thing', 'popup-feat-thing'],
		['leading and trailing junk', '--feat-thing--', 'popup-feat-thing'],
	])('handles %s', (_case, branch, expected) => {
		expect(previewWorkerName(branch)).toBe(expected)
	})

	it('never exceeds the length Cloudflare allows', () => {
		for (const branch of [LONG_BRANCH, 'x'.repeat(300), 'a/'.repeat(100)]) {
			expect(previewWorkerName(branch).length).toBeLessThanOrEqual(MAX_NAME_LENGTH)
		}
	})

	it('only ever produces characters Cloudflare allows', () => {
		for (const branch of ['Feat/Thing_v2.1', LONG_BRANCH, 'ünïcödé/brânch']) {
			expect(previewWorkerName(branch)).toMatch(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/)
		}
	})

	it('keeps long branches that share a prefix apart', () => {
		// Truncation alone would collide these onto one Worker, and so onto one
		// set of Durable Objects.
		const shared = 'feat/an-extremely-long-shared-prefix-that-exceeds-the-budget-'
		expect(previewWorkerName(`${shared}one`)).not.toBe(previewWorkerName(`${shared}two`))
	})

	it('can never collide with the production Worker', () => {
		for (const branch of ['main', 'popup', 'pop/up', '-popup-']) {
			expect(previewWorkerName(branch)).not.toBe(PRODUCTION_NAME)
		}
	})

	it.each([
		['an empty string', ''],
		['whitespace', '   '],
		['only punctuation', '///'],
	])('refuses %s rather than guessing', (_case, branch) => {
		expect(() => previewWorkerName(branch)).toThrow()
	})
})
