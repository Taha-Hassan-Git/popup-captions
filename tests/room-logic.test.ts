import { beforeEach, describe, expect, it } from '@jest/globals'
import { MAX_CAPTIONS, RoomManager } from '../room-logic/RoomManager'

// Constants for player names
const PLAYER_1 = 'player1'
const PLAYER_2 = 'player2'

// Test constants
const ROOM_ID = 'test-room'

let roomManager: RoomManager

describe('When creating a room...', () => {
	roomManager = RoomManager.createNew({
		playerName: PLAYER_1,
		playerId: PLAYER_1,
		roomId: ROOM_ID,
		role: 'mic',
	})
	const roomState = roomManager.getState()

	it('returns a room with the correct basic information', () => {
		expect(roomState.roomId).toEqual(ROOM_ID)
	})

	it('returns a room with the creator and their role', () => {
		expect(roomState.players).toHaveLength(1)
		expect(roomState.players[0].name).toEqual(PLAYER_1)
		expect(roomState.players[0].role).toEqual('mic')
	})
})

describe('When joining a room...', () => {
	beforeEach(() => {
		roomManager = RoomManager.createNew({
			playerName: PLAYER_1,
			playerId: PLAYER_1,
			roomId: ROOM_ID,
			role: 'mic',
		})
	})

	it('adds players with their chosen role', () => {
		roomManager.handleAction({
			type: 'player-joined',
			payload: { id: PLAYER_2, name: PLAYER_2, role: 'mic' },
		})

		const roomState = roomManager.getState()
		expect(roomState.players).toHaveLength(2)
		expect(roomState.players[1].name).toEqual(PLAYER_2)
		expect(roomState.players[1].role).toEqual('mic')
	})

	it('adds audience members without a name', () => {
		for (const id of [PLAYER_2, 'player3']) {
			roomManager.handleAction({
				type: 'player-joined',
				payload: { id, name: 'ignored', role: 'audience' },
			})
		}

		const [, ...audience] = roomManager.getState().players
		expect(audience.map(({ name, role }) => ({ name, role }))).toEqual([
			{ name: '', role: 'audience' },
			{ name: '', role: 'audience' },
		])
	})

	it('updates a rejoining player instead of duplicating them', () => {
		roomManager.handleAction({
			type: 'player-joined',
			payload: { id: PLAYER_1, name: 'renamed', role: 'mic' },
		})

		const [player] = roomManager.getState().players
		expect(roomManager.getState().players).toHaveLength(1)
		expect(player.name).toEqual('renamed')
	})

	it('gives a different mic with the same name a distinct name', () => {
		roomManager.handleAction({
			type: 'player-joined',
			payload: { id: PLAYER_2, name: PLAYER_1, role: 'mic' },
		})

		const players = roomManager.getState().players
		expect(players).toHaveLength(2)
		expect(players[1].name).toEqual(`${PLAYER_1} (2)`)
	})

	it('numbers further namesakes, ignoring capitals and spaces', () => {
		for (const [id, name] of [
			[PLAYER_2, PLAYER_1],
			['player3', ` ${PLAYER_1.toUpperCase()} `],
		]) {
			roomManager.handleAction({ type: 'player-joined', payload: { id, name, role: 'mic' } })
		}

		const names = roomManager.getState().players.map((player) => player.name)
		expect(names).toEqual([PLAYER_1, `${PLAYER_1} (2)`, `${PLAYER_1.toUpperCase()} (3)`])
	})
})

describe('When a mic replaces another...', () => {
	beforeEach(() => {
		roomManager = RoomManager.createNew({
			playerName: 'Sam',
			playerId: 'old-sam',
			roomId: ROOM_ID,
			role: 'mic',
		})
		roomManager.handleAction({
			type: 'player-joined',
			payload: { id: PLAYER_2, name: 'Alex', role: 'mic' },
		})
		roomManager.handleAction({
			type: 'caption',
			payload: { id: 'c1', playerId: 'old-sam', text: 'hello', final: true },
		})
		roomManager.handleAction({
			type: 'player-replaced',
			payload: { replacedId: 'old-sam', name: 'Sam', id: 'new-sam' },
		})
	})

	it('takes their place in the room, so they keep their colour', () => {
		expect(roomManager.getState().players).toEqual([
			{ id: 'new-sam', name: 'Sam', role: 'mic' },
			{ id: PLAYER_2, name: 'Alex', role: 'mic' },
		])
	})

	it('keeps their earlier captions under the new id', () => {
		expect(roomManager.getState().captions).toEqual([
			{ id: 'c1', playerId: 'new-sam', text: 'hello', final: true },
		])
	})

	it('ignores captions still coming from the replaced device', () => {
		roomManager.handleAction({
			type: 'caption',
			payload: { id: 'c2', playerId: 'old-sam', text: 'stale', final: true },
		})
		expect(roomManager.getState().captions).toHaveLength(1)
	})

	it('just joins when the speaker to replace has gone', () => {
		roomManager.handleAction({
			type: 'player-replaced',
			payload: { replacedId: 'missing', name: 'Alex', id: 'player3' },
		})
		expect(roomManager.getState().players.at(-1)).toEqual({
			id: 'player3',
			name: 'Alex (2)',
			role: 'mic',
		})
	})
})

describe('When captioning...', () => {
	const caption = (id: string, text: string, final: boolean, playerId = PLAYER_1) => {
		roomManager.handleAction({ type: 'caption', payload: { id, text, final, playerId } })
	}

	beforeEach(() => {
		roomManager = RoomManager.createNew({
			playerName: PLAYER_1,
			playerId: PLAYER_1,
			roomId: ROOM_ID,
			role: 'mic',
		})
		roomManager.handleAction({
			type: 'player-joined',
			payload: { id: PLAYER_2, name: PLAYER_2, role: 'audience' },
		})
	})

	it('starts with no captions', () => {
		expect(roomManager.getState().captions).toEqual([])
	})

	it('updates an interim caption in place until it is final', () => {
		caption('c1', 'hello', false)
		caption('c1', 'hello world', false)
		caption('c1', 'Hello world.', true)

		expect(roomManager.getState().captions).toEqual([
			{ id: 'c1', playerId: PLAYER_1, text: 'Hello world.', final: true },
		])
	})

	it('ignores captions from audience members and unknown players', () => {
		caption('c1', 'hi', true, PLAYER_2)
		caption('c2', 'hi', true, 'stranger')

		expect(roomManager.getState().captions).toHaveLength(0)
	})

	it('removes a caption that becomes empty', () => {
		caption('c1', 'um', false)
		caption('c1', '  ', true)

		expect(roomManager.getState().captions).toHaveLength(0)
	})

	it(`keeps only the latest ${MAX_CAPTIONS} captions`, () => {
		for (let i = 0; i < MAX_CAPTIONS + 5; i++) caption(`c${i}`, `line ${i}`, true)

		const captions = roomManager.getState().captions
		expect(captions).toHaveLength(MAX_CAPTIONS)
		expect(captions[0].id).toBe('c5')
	})
})
