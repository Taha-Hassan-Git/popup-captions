'use client'
import { usePathname } from 'next/navigation'
import { RoomProvider, useRoomState } from '../hooks/useRoomState'
import { usePlayerId } from '../hooks/usePlayerId'
import { LoadingScreen } from './LoadingScreen'
import { RoomScreen } from './RoomScreen'

const ROUTE = '/room/'
export default function RoomContainer() {
	const path = usePathname()
	const roomId = path.slice(ROUTE.length)
	const playerId = usePlayerId()

	if (!playerId) {
		return <LoadingScreen />
	}

	return (
		<RoomProvider playerId={playerId} roomId={roomId}>
			<Room />
		</RoomProvider>
	)
}

function Room() {
	const roomState = useRoomState()
	return roomState ? <RoomScreen /> : <LoadingScreen />
}
