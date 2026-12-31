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
	})

	test.describe('Speakers with the same name', () => {
		const dialog = (player: PlayerContext) => player.page.getByRole('dialog')

		test('Keep both joins as "Name (2)" when the other speaker is connected', async ({
			createPlayerContext,
		}) => {
			const [player1, player2] = await createPlayerContext(2)
			const roomId = await createRoom(player1, 'SameName')

			await fillJoinForm(player2, roomId, 'samename')
			await expect(dialog(player2)).toContainText('This room already has a speaker named SameName')
			await expect(dialog(player2)).toContainText('SameName has the room open right now')
			await player2.page.getByRole('button', { name: 'Keep both' }).click()

			await expect(player2.roomPage.startCaptioningButton).toBeVisible()
			await expect(player1.roomPage.speakers).toHaveCount(2)
			await expect(player1.page.getByTestId('speaker-bar')).toContainText('samename (2)')
		})

		test('Replace takes over a speaker who has left, keeping one speaker', async ({
			createPlayerContext,
		}) => {
			const [player1, player2, audience] = await createPlayerContext(3)
			const roomId = await createRoom(player1, 'Sam')
			await joinRoom(audience, roomId, null, 'audience')
			await player1.page.close()

			await fillJoinForm(player2, roomId, 'Sam')
			await expect(dialog(player2)).toContainText('If that’s you on another phone or browser')
			await player2.page.getByRole('button', { name: 'Replace the other Sam' }).click()

			await expect(player2.roomPage.startCaptioningButton).toBeVisible()
			await expect(audience.roomPage.speakers).toHaveCount(1)
		})

		test('Change my name refuses names already in the room', async ({ createPlayerContext }) => {
			const [player1, player2, player3] = await createPlayerContext(3)
			const roomId = await createRoom(player1, 'Sam')
			await joinRoom(player2, roomId, 'Alex', 'mic')

			await fillJoinForm(player3, roomId, 'Sam')
			await player3.page.getByRole('button', { name: 'Change my name' }).click()
			const newName = player3.page.getByLabel('Your new name')
			await newName.fill(' alex')
			await expect(dialog(player3)).toContainText('Someone in this room is already called Alex.')
			await expect(player3.page.getByRole('button', { name: 'Join', exact: true })).toBeDisabled()

			await newName.fill('Jo')
			await player3.page.getByRole('button', { name: 'Join as Jo' }).click()
			await expect(player3.roomPage.startCaptioningButton).toBeVisible()
			await expect(player1.page.getByTestId('speaker-bar')).toContainText('Jo')
			await expect(player1.roomPage.speakers).toHaveCount(3)
		})

		test('A copied link takes over without asking, and the old device is told', async ({
			createPlayerContext,
		}) => {
			const [oldDevice, newDevice] = await createPlayerContext(2)
			const roomId = await createRoom(oldDevice, 'Sam')
			const oldId = await oldDevice.page.evaluate(() => localStorage.getItem('playerId'))

			await newDevice.page.goto(`/?roomId=${roomId}&role=mic&name=Sam&replaces=${oldId}`)
			await newDevice.homePage.joinRoomFormButton.click()

			await expect(newDevice.roomPage.startCaptioningButton).toBeVisible()
			await expect(newDevice.roomPage.speakers).toHaveCount(1)
			await expect(dialog(oldDevice)).toContainText('Another device took over as Sam')
			await expect(oldDevice.roomPage.startCaptioningButton).toBeHidden()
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

/** Fills in the join form as a mic and submits it, without waiting to get in. */
async function fillJoinForm(context: PlayerContext, roomId: string, name: string) {
	await context.homePage.goto()
	await context.homePage.joinExistingButton.click()
	await context.homePage.roomIdInput.fill(roomId)
	await context.homePage.micRoleOption.click()
	await context.homePage.nameInput.fill(name)
	await context.homePage.joinRoomFormButton.click()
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
