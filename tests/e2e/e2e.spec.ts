import { expect, PlayerContext, test } from './fixtures/room-test'

test.describe('Player join behaviour', () => {
	test.describe('Homepage', () => {
		test.beforeEach(async ({ homePage }) => {
			await homePage.goto()
		})

		test('Should load homepage elements', async ({ homePage }) => {
			expect(homePage.header).toBeTruthy()
			await expect(homePage.createNewButton).toBeVisible()
			await expect(homePage.joinExistingButton).toBeVisible()
		})

		test('Can toggle between create and join room forms', async ({ homePage }) => {
			// Open the create room form
			await homePage.createNewButton.click()
			await expect(homePage.createRoomFormButton).toBeVisible()
			await expect(homePage.joinRoomFormButton).toBeHidden()

			// The submit button is disabled until a role is chosen, and mics also need a name
			await expect(homePage.createRoomFormButton).toBeDisabled()
			await homePage.micRoleOption.click()
			await expect(homePage.createRoomFormButton).toBeDisabled()
			await homePage.nameInput.fill('PlayerName')
			await expect(homePage.createRoomFormButton).toBeEnabled()

			// The audience don't need a name
			await homePage.audienceRoleOption.click()
			await expect(homePage.nameInput).toBeHidden()
			await expect(homePage.createRoomFormButton).toBeEnabled()

			// Switch to the join room form
			await homePage.joinExistingButton.click()
			await expect(homePage.createRoomFormButton).toBeHidden()
			await expect(homePage.joinRoomFormButton).toBeVisible()
		})

		test('Can create a room and go straight in', async ({ homePage, roomPage }) => {
			await homePage.createNewButton.click()
			await homePage.micRoleOption.click()
			await homePage.nameInput.fill('PlayerName')
			await homePage.createRoomFormButton.click()

			await expect(roomPage.startCaptioningButton).toBeVisible()
			await expect(roomPage.speakers).toHaveCount(1)

			await roomPage.inviteButton.click()
			await expect(roomPage.roomId).toHaveText(roomPage.getRoomIdFromUrl())
		})
	})

	test.describe('Room', () => {
		test('Multiple speakers can join the same room', async ({ createPlayerContext }) => {
			const [player1, player2, player3] = await createPlayerContext(3)

			// Host creates the room
			const roomId = await createRoom(player1, 'Player1')

			// Player 2 joins
			await joinRoom(player2, roomId, 'Player2', 'mic')
			await expect(player1.roomPage.speakers).toHaveCount(2)
			await expect(player2.roomPage.speakers).toHaveCount(2)

			// Player 3 joins
			await joinRoom(player3, roomId, 'Player3', 'mic')
			await expect(player1.roomPage.speakers).toHaveCount(3)
			await expect(player2.roomPage.speakers).toHaveCount(3)
			await expect(player3.roomPage.speakers).toHaveCount(3)
		})

		test('Audience members are not shown as speakers', async ({ createPlayerContext }) => {
			const [player1, player2] = await createPlayerContext(2)

			const roomId = await createRoom(player1, 'Player1')
			await joinRoom(player2, roomId, null, 'audience')

			await expect(player2.roomPage.speakers).toHaveCount(1)
			await expect(player2.roomPage.startCaptioningButton).toBeHidden()
		})

		test('Scanning the QR code fills in a room code that cannot be changed', async ({
			createPlayerContext,
		}) => {
			const [host, guest] = await createPlayerContext(2)
			const roomId = await createRoom(host, 'Host')

			await guest.page.goto(`/?roomId=${roomId}`)
			await expect(guest.homePage.roomIdInput).toHaveValue(roomId)
			await expect(guest.homePage.roomIdInput).not.toBeEditable()
			await expect(guest.homePage.createNewButton).toBeHidden()

			await guest.homePage.audienceRoleOption.click()
			await guest.homePage.joinRoomFormButton.click()
			await expect(guest.roomPage.inviteButton).toBeVisible()
			expect(guest.roomPage.getRoomIdFromUrl()).toBe(roomId)
		})

		test('Players with duplicate names can still join', async ({ createPlayerContext }) => {
			const [player1, player2] = await createPlayerContext(2)

			// Host creates the room
			const roomId = await createRoom(player1, 'SameName')

			// Player 2 joins with the same name
			await joinRoom(player2, roomId, 'SameName', 'mic')
			await expect(player1.roomPage.speakers).toHaveCount(2)
			await expect(player2.roomPage.speakers).toHaveCount(2)
		})
	})

	test.describe('Captions', () => {
		test('Captions from a mic appear for the audience', async ({ createPlayerContext }) => {
			const [mic, audience] = await createPlayerContext(2)

			// Real speech recognition can't run headless, so stub it and drive it by hand.
			await mic.page.addInitScript(() => {
				class FakeSpeechRecognition {
					onresult: ((event: unknown) => void) | null = null
					onend: (() => void) | null = null
					start() {
						;(window as unknown as { __recognition: unknown }).__recognition = this
					}
					stop() {
						this.onend?.()
					}
					abort() {}
				}
				;(window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition =
					FakeSpeechRecognition
				;(window as unknown as { SpeechRecognition: unknown }).SpeechRecognition =
					FakeSpeechRecognition
			})

			const roomId = await createRoom(mic, 'Speaker')
			await joinRoom(audience, roomId, null, 'audience')

			await mic.roomPage.startCaptioningButton.click()
			await mic.page.evaluate(() => {
				const recognition = (
					window as unknown as { __recognition: { onresult: (event: unknown) => void } }
				).__recognition
				const result = Object.assign([{ transcript: 'Hello from the mic' }], { isFinal: true })
				recognition.onresult({ resultIndex: 0, results: [result] })
			})

			await expect(audience.page.getByTestId('caption-feed')).toContainText('Hello from the mic')
			await expect(audience.page.getByTestId('caption-feed')).toContainText('Speaker')

			const speakerBar = audience.page.getByTestId('speaker-bar')
			const micSpeakerBar = mic.page.getByTestId('speaker-bar')
			await Promise.all([
				expect(speakerBar).toContainText('Speaker, speaking'),
				expect(micSpeakerBar).toContainText('Speaker (you), speaking'),
			])
			await expect(speakerBar).not.toContainText('speaking')
			await expect(micSpeakerBar).not.toContainText('speaking')
		})
	})
})

async function createRoom(context: PlayerContext, name: string): Promise<string> {
	await context.homePage.goto()
	await context.homePage.createNewButton.click()
	await context.homePage.micRoleOption.click()
	await context.homePage.nameInput.fill(name)
	await context.homePage.createRoomFormButton.click()

	await expect(context.roomPage.startCaptioningButton).toBeVisible()
	return context.roomPage.getRoomIdFromUrl()
}

async function joinRoom(
	context: PlayerContext,
	roomId: string,
	name: string | null,
	role: 'mic' | 'audience'
) {
	await context.homePage.goto()
	await context.homePage.joinExistingButton.click()
	await context.homePage.roomIdInput.fill(roomId)
	if (role === 'mic') {
		await context.homePage.micRoleOption.click()
		await context.homePage.nameInput.fill(name ?? '')
	} else {
		await context.homePage.audienceRoleOption.click()
	}
	await context.homePage.joinRoomFormButton.click()

	await expect(context.roomPage.inviteButton).toBeVisible()
	// The mic button only appears once this phone has joined as a mic
	if (role === 'mic') await expect(context.roomPage.startCaptioningButton).toBeVisible()
}
