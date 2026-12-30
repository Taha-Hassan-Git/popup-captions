import type { NameTakenResponse, RoomFormInfo, RoomInfo } from '../../../room-logic/types'
import { PARTYKIT_HTTP_ORIGIN } from '../env'

export type JoinResult =
	| { status: 'joined'; room: RoomInfo }
	| { status: 'name-taken'; nameTaken: NameTakenResponse }
	| { status: 'error'; message: string }

/** Creates the room if it doesn't exist, then adds this player to it. */
export async function joinRoom(info: RoomFormInfo): Promise<JoinResult> {
	try {
		const res = await fetch(
			`${PARTYKIT_HTTP_ORIGIN}/parties/room-server/${encodeURIComponent(info.roomId)}`,
			{
				method: 'POST',
				body: JSON.stringify(info),
				headers: { 'Content-Type': 'application/json' },
			}
		)
		if (res.status === 409) {
			return { status: 'name-taken', nameTaken: (await res.json()) as NameTakenResponse }
		}
		if (!res.ok) throw new Error(await res.text())
		return { status: 'joined', room: (await res.json()) as RoomInfo }
	} catch (error) {
		console.error(`Error creating or joining room ${info.roomId}`, error)
		return {
			status: 'error',
			message: 'Couldn’t reach the room. Check your connection and try again.',
		}
	}
}
