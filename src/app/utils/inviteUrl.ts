import type { Role } from '../../../room-logic/types'

/**
 * What the join form fills in from a link. `replaces` is the id of a mic the new browser takes
 * over without asking, for a speaker moving to another browser.
 */
export type JoinLink = { roomId?: string; role?: Role; name?: string; replaces?: string }

/** A link to the join form, pre-filled with whatever is given. */
export function getJoinUrl({ roomId, role, name, replaces }: JoinLink): string {
	const url = new URL('/', window.location.origin)
	const lanAddress = process.env.NEXT_PUBLIC_DEV_LAN_ADDRESS
	if (lanAddress) url.hostname = lanAddress
	if (roomId) url.searchParams.set('roomId', roomId)
	if (role) url.searchParams.set('role', role)
	if (name?.trim()) url.searchParams.set('name', name.trim())
	if (replaces) url.searchParams.set('replaces', replaces)
	return url.toString()
}

/** The link that joins a room, as the QR codes use. */
export function getInviteUrl(roomId: string): string {
	return getJoinUrl({ roomId })
}
