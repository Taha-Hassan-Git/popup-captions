import { describe, expect, it, jest } from '@jest/globals'
import { resolvePartyHost } from '../scripts/party-host'

const SUB = 'example'
const BRANCH = 'claude/modest-dirac-loy7t4'
const silent = { warn: () => {} }

describe('resolvePartyHost', () => {
	describe('building locally...', () => {
		it('leaves the host empty, so the app uses the dev server’s /parties proxy', () => {
			expect(resolvePartyHost({}, silent)).toBe('')
		})

		it('honours an explicit host, e.g. to try a deployed Worker locally', () => {
			expect(
				resolvePartyHost({ NEXT_PUBLIC_PARTYKIT_HOST: `popup.${SUB}.workers.dev` }, silent)
			).toBe(`popup.${SUB}.workers.dev`)
		})
	})

	describe('building on Vercel...', () => {
		const production = { VERCEL: '1', VERCEL_ENV: 'production', WORKERS_SUBDOMAIN: SUB }
		const preview = {
			VERCEL: '1',
			VERCEL_ENV: 'preview',
			WORKERS_SUBDOMAIN: SUB,
			VERCEL_GIT_COMMIT_REF: BRANCH,
		}

		it('sends production to the production Worker', () => {
			expect(resolvePartyHost(production, silent)).toBe(`popup.${SUB}.workers.dev`)
		})

		it("sends a preview to its own branch's Worker", () => {
			expect(resolvePartyHost(preview, silent)).toBe(
				`popup-claude-modest-dirac-loy7t4.${SUB}.workers.dev`
			)
		})

		it('ignores a leftover explicit host rather than pointing a preview at production', () => {
			const stale = { ...preview, NEXT_PUBLIC_PARTYKIT_HOST: `popup.${SUB}.workers.dev` }
			expect(resolvePartyHost(stale, silent)).toBe(
				`popup-claude-modest-dirac-loy7t4.${SUB}.workers.dev`
			)
		})

		it('says so when it ignores one, so the stale setting can be found and removed', () => {
			const warn = jest.fn()
			resolvePartyHost({ ...preview, NEXT_PUBLIC_PARTYKIT_HOST: 'somewhere.example' }, { warn })
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('NEXT_PUBLIC_PARTYKIT_HOST'))
		})

		it('fails the build when the subdomain is missing, rather than guessing', () => {
			expect(() => resolvePartyHost({ VERCEL: '1', VERCEL_ENV: 'preview' }, silent)).toThrow(
				/WORKERS_SUBDOMAIN/
			)
		})

		it('fails the build when a preview has no branch, rather than falling back to production', () => {
			const { VERCEL_GIT_COMMIT_REF, ...noBranch } = preview
			void VERCEL_GIT_COMMIT_REF
			expect(() => resolvePartyHost(noBranch, silent)).toThrow(/VERCEL_GIT_COMMIT_REF/)
		})
	})
})
