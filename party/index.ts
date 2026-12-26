import { type Connection, routePartykitRequest, Server } from 'partyserver'
import { playerNameFor, RoomManager } from '../room-logic/RoomManager'
import { Action, isRole, RoomFormInfo, RoomInfo } from '../room-logic/types'

type Env = {
	RoomServer: DurableObjectNamespace<RoomServer>
}

export class RoomServer extends Server<Env> {
	roomManager: RoomManager | undefined

	async onStart() {
		const savedRoom = await this.ctx.storage.get<RoomInfo>('room')
		if (savedRoom) {
			this.roomManager = new RoomManager(savedRoom)
		}
	}

	async onRequest(req: Request) {
		const formInfo = (await req.json()) as RoomFormInfo
		if (!isRole(formInfo.role)) {
			return new Response('Invalid role', { status: 400 })
		}
		if (formInfo.role === 'mic' && !playerNameFor('mic', formInfo.playerName)) {
			return new Response('Mics need a name', { status: 400 })
		}
		try {
			if (!this.roomManager) {
				// setting up a new room
				this.roomManager = RoomManager.createNew(formInfo)
				await this.saveRoom()
			} else {
				// new player joining an existing room
				this.roomManager.handleAction({
					type: 'player-joined',
					payload: {
						name: formInfo.playerName,
						id: formInfo.playerId,
						role: formInfo.role,
					},
				})
				await this.saveRoom()
				this.broadcast(JSON.stringify(this.roomManager.getState()))
			}
			return new Response(JSON.stringify(this.roomManager.getState()), {
				status: 200,
				headers: { 'Content-Type': 'application/json' },
			})
		} catch {
			return new Response('Error creating room', { status: 500 })
		}
	}

	onConnect(connection: Connection) {
		if (!this.roomManager) return
		connection.send(JSON.stringify(this.roomManager.getState()))
	}

	onMessage(connection: Connection, message: string | ArrayBuffer) {
		if (!this.roomManager) return

		const raw = typeof message === 'string' ? message : new TextDecoder().decode(message)
		let action: Action
		try {
			action = JSON.parse(raw) as Action
		} catch {
			return
		}
		if (action.type === 'caption') {
			// the socket id is the player id, so mics can't caption as someone else
			action = { ...action, payload: { ...action.payload, playerId: connection.id } }
		}
		this.roomManager.handleAction(action)
		this.broadcast(JSON.stringify(this.roomManager.getState()))
		if (action.type === 'caption' && action.payload.final) {
			void this.saveRoom()
		}
	}

	async saveRoom() {
		if (this.roomManager) {
			await this.ctx.storage.put<RoomInfo>('room', this.roomManager.getState())
		}
	}
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		return (await routePartykitRequest(request, env)) || new Response('Not Found', { status: 404 })
	},
} satisfies ExportedHandler<Env>
