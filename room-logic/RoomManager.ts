import { uniqueSpeakerName } from './names'
import { Action, Caption, Player, Role, RoomFormInfo, RoomInfo } from './types'

export const MAX_CAPTIONS = 50
export const MAX_CAPTION_LENGTH = 1000

/** Only mics are shown by name, so audience members don't have one. */
export function playerNameFor(role: Role, name: unknown): string {
	return role === 'mic' ? String(name ?? '').trim() : ''
}

export class RoomManager {
	private room: RoomInfo

	constructor(roomInfo?: RoomInfo) {
		if (roomInfo) {
			// rooms saved before captions existed have no captions field
			this.room = { ...roomInfo, captions: roomInfo.captions ?? [] }
		} else {
			throw new Error('Room info is required to initialize RoomManager')
		}
	}

	static createNew(formInfo: RoomFormInfo): RoomManager {
		const initialRoom: RoomInfo = {
			roomId: formInfo.roomId,
			players: [
				{
					name: playerNameFor(formInfo.role, formInfo.playerName),
					id: formInfo.playerId,
					role: formInfo.role,
				},
			],
			captions: [],
		}

		return new RoomManager(initialRoom)
	}

	getState(): RoomInfo {
		return this.room
	}

	handleAction(action: Action): void {
		switch (action.type) {
			case 'player-joined': {
				const { name, id, role } = action.payload
				this.handlePlayerJoined(name, id, role)
				break
			}
			case 'player-replaced': {
				const { replacedId, name, id } = action.payload
				this.handlePlayerReplaced(replacedId, name, id)
				break
			}
			case 'caption': {
				this.handleCaption(action.payload)
				break
			}
		}
	}

	private handleCaption(caption: Caption): void {
		const speaker = this.room.players.find((player) => player.id === caption.playerId)
		if (speaker?.role !== 'mic') return

		const text = String(caption.text).trim().slice(0, MAX_CAPTION_LENGTH)
		const existing = this.room.captions.some((c) => c.id === caption.id)

		let captions: Caption[]
		if (!text) {
			captions = this.room.captions.filter((c) => c.id !== caption.id)
		} else {
			const updated: Caption = {
				id: String(caption.id),
				playerId: speaker.id,
				text,
				final: Boolean(caption.final),
			}
			captions = existing
				? this.room.captions.map((c) => (c.id === caption.id ? updated : c))
				: [...this.room.captions, updated]
		}

		this.room = { ...this.room, captions: captions.slice(-MAX_CAPTIONS) }
	}

	private handlePlayerJoined(playerName: string, id: string, role: Role): void {
		const name = playerNameFor(role, playerName)
		const nameToUse = role === 'mic' ? uniqueSpeakerName(this.room.players, name, [id]) : name

		const joiningPlayer: Player = { name: nameToUse, id, role }
		const isRejoining = this.room.players.some((player) => player.id === id)

		const newPlayers = isRejoining
			? this.room.players.map((player) => (player.id === id ? joiningPlayer : player))
			: [...this.room.players, joiningPlayer]

		this.room = { ...this.room, players: newPlayers }
	}

	private handlePlayerReplaced(replacedId: string, playerName: string, id: string): void {
		const replaced = this.room.players.find((player) => player.id === replacedId)
		if (replaced?.role !== 'mic' || replacedId === id) {
			this.handlePlayerJoined(playerName, id, 'mic')
			return
		}
		const name = uniqueSpeakerName(this.room.players, playerNameFor('mic', playerName), [
			replacedId,
			id,
		])
		// the new player takes the old one's place, so it keeps the same colour
		const players = this.room.players
			.filter((player) => player.id !== id)
			.map((player) => (player.id === replacedId ? { name, id, role: 'mic' as const } : player))
		const captions = this.room.captions.map((caption) =>
			caption.playerId === replacedId ? { ...caption, playerId: id } : caption
		)
		this.room = { ...this.room, players, captions }
	}
}
