import { test as base, BrowserContext, Page } from '@playwright/test'
import { HomePage } from './pages/HomePage'
import { RoomPage } from './pages/RoomPage'

/**
 * Represents a single player with their own browser page and page objects.
 */
export type PlayerContext = {
	page: Page
	homePage: HomePage
	roomPage: RoomPage
}

type Fixtures = {
	homePage: HomePage
	roomPage: RoomPage
	/** Creates `count` isolated players, each in their own browser context. */
	createPlayerContext: (count: number) => Promise<PlayerContext[]>
}

export const test = base.extend<Fixtures>({
	homePage: async ({ page }, use) => {
		await use(new HomePage(page))
	},
	roomPage: async ({ page }, use) => {
		await use(new RoomPage(page))
	},
	createPlayerContext: async ({ browser }, use) => {
		const contexts: BrowserContext[] = []

		const create = async (count: number): Promise<PlayerContext[]> => {
			const players: PlayerContext[] = []
			for (let i = 0; i < count; i++) {
				const context = await browser.newContext()
				contexts.push(context)
				const page = await context.newPage()
				players.push({
					page,
					homePage: new HomePage(page),
					roomPage: new RoomPage(page),
				})
			}
			return players
		}

		await use(create)

		for (const context of contexts) {
			await context.close()
		}
	},
})

export { expect } from '@playwright/test'
