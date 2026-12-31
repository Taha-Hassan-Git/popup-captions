import type { Player } from './types'

/** Names match whatever their capitals or surrounding spaces, so "Sam" and " sam" clash. */
export function isSameName(a: string, b: string): boolean {
	return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()
}

/** The mic, other than `exceptId`, already using this name. */
export function findSpeakerNamed(
	players: Player[],
	name: string,
	exceptId?: string
): Player | undefined {
	return players.find(
		(player) => player.role === 'mic' && player.id !== exceptId && isSameName(player.name, name)
	)
}

/** The name as given if it's free, otherwise "Name (2)", "Name (3)" and so on, as file managers do. */
export function uniqueSpeakerName(
	players: Player[],
	name: string,
	exceptIds: string[] = []
): string {
	const others = players.filter((player) => !exceptIds.includes(player.id))
	if (!findSpeakerNamed(others, name)) return name
	for (let n = 2; ; n++) {
		const candidate = `${name} (${n})`
		if (!findSpeakerNamed(others, candidate)) return candidate
	}
}
