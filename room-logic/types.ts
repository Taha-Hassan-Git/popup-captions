export type Action =
	| { type: 'player-joined'; payload: { name: string; id: string; role: Role } }
	/** A new player takes over a mic's place, colour and captions; the old id leaves the room. */
	| { type: 'player-replaced'; payload: { replacedId: string; name: string; id: string } }
	| { type: 'caption'; payload: Caption }

/** A caption id is reused while a phrase is interim, then sent once more with `final: true`. */
export type Caption = {
	id: string
	playerId: string
	text: string
	final: boolean
}

export const roles = ['mic', 'audience'] as const
export type Role = (typeof roles)[number]

export function isRole(value: unknown): value is Role {
	return roles.includes(value as Role)
}

export type Player = {
	name: string
	id: string
	role: Role
}

export interface RoomInfo {
	roomId: string
	players: Player[]
	captions: Caption[]
}

export type RoomState = RoomInfo | null

/**
 * What to do when a mic joins with a name another mic already has. 'ask' gets a
 * NameTakenResponse back so the person can choose; leaving it out keeps both.
 */
export type NameTakenChoice = 'ask' | 'replace' | 'keep-both'

export interface RoomFormInfo {
	roomId: string
	playerName: string
	playerId: string
	role: Role
	onNameTaken?: NameTakenChoice
	/** The id of a mic this player takes over, whatever its name, from a copied link. */
	replaces?: string
}

/** The 409 body when a mic's name is taken and it asked to choose. */
export interface NameTakenResponse {
	error: 'name-taken'
	/** The name as the existing speaker has it. */
	name: string
	/** Whether the existing speaker has the room open right now. */
	connected: boolean
	/** Every speaker's name, so a new name can be checked before joining again. */
	speakerNames: string[]
}
