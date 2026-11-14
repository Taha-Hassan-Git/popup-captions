import usePartySocket from 'partysocket/react'
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Action, Player, RoomInfo, RoomState } from '../../../room-logic/types'
import { PARTYKIT_HOST, PARTYKIT_SOCKET_PROTOCOL } from '../env'

interface RoomContextValue {
	roomState: RoomState
	dispatch: (action: Action) => void
	localPlayer: Player | null
}

const roomContext = createContext<RoomContextValue>({
	roomState: null,
	dispatch: () => {},
	localPlayer: null,
})

export function RoomProvider({
	children,
	playerId,
	roomId,
}: {
	children: React.ReactNode
	playerId: string
	roomId: string
}) {
	const [roomState, setRoomState] = useState<RoomState>(null)

	const socket = usePartySocket({
		host: PARTYKIT_HOST,
		protocol: PARTYKIT_SOCKET_PROTOCOL,
		party: 'room-server',
		room: roomId,
		id: playerId,
		onMessage(event) {
			const message = JSON.parse(event.data) as RoomInfo
			if (message) setRoomState(message)
		},
	})

	const localPlayer = useMemo(() => {
		if (!roomState) return null
		return roomState.players.find((player) => player.id === playerId) ?? null
	}, [roomState, playerId])

	const dispatch = useCallback(
		(action: Action) => {
			socket.send(JSON.stringify(action))
		},
		[socket]
	)

	return (
		<roomContext.Provider value={{ roomState, dispatch, localPlayer }}>
			{children}
		</roomContext.Provider>
	)
}

export function useRoomState(): RoomState {
	return useContext(roomContext).roomState
}

export function useDispatch(): (action: Action) => void {
	return useContext(roomContext).dispatch
}

/** The local player, or null if viewing as a spectator (never joined a room). */
export function useLocalPlayer(): Player | null {
	return useContext(roomContext).localPlayer
}

/** Asserts the room has loaded. */
export function useActiveRoom(): { roomState: RoomInfo; dispatch: (action: Action) => void } {
	const { roomState, dispatch } = useContext(roomContext)
	if (!roomState) {
		throw new Error('Room is still loading')
	}
	return { roomState, dispatch }
}
