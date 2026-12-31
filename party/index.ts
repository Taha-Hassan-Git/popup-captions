import { type Connection, routePartykitRequest, Server } from 'partyserver'
import { findSpeakerNamed } from '../room-logic/names'
import { playerNameFor, RoomManager } from '../room-logic/RoomManager'
import { Action, isRole, NameTakenResponse, RoomFormInfo, RoomInfo } from '../room-logic/types'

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
				const action = this.joinAction(this.roomManager, formInfo)
				if (action instanceof Response) return action
				this.roomManager.handleAction(action)
				await this.saveRoom()
				this.broadcast(JSON.stringify(this.roomManager.getState()))
			}
			return json(this.roomManager.getState())
		} catch {
			return new Response('Error creating room', { status: 500 })
		}
	}

	/** How a player joins an existing room, or a 409 asking them to choose if their name is taken. */
	joinAction(roomManager: RoomManager, formInfo: RoomFormInfo): Action | Response {
		const { players } = roomManager.getState()
		const name = playerNameFor(formInfo.role, formInfo.playerName)
		const id = String(formInfo.playerId)
		const joined: Action = { type: 'player-joined', payload: { name, id, role: formInfo.role } }
		const rejoining = players.some((player) => player.id === id)
		if (formInfo.role !== 'mic' || rejoining) return joined

		const replaceTarget = formInfo.replaces
			? players.find((player) => player.id === formInfo.replaces && player.role === 'mic')
			: undefined
		const namesake = findSpeakerNamed(players, name, id)
		const replaced = replaceTarget ?? (formInfo.onNameTaken === 'replace' ? namesake : undefined)
		if (replaced) {
			return { type: 'player-replaced', payload: { replacedId: replaced.id, name, id } }
		}
		if (namesake && formInfo.onNameTaken === 'ask') {
			const body: NameTakenResponse = {
				error: 'name-taken',
				name: namesake.name,
				connected: !!this.getConnection(namesake.id),
				speakerNames: players.filter((player) => player.role === 'mic').map((p) => p.name),
			}
			return json(body, 409)
		}
		// 'keep-both', or a client that doesn't ask: the room gives them "Name (2)"
		return joined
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
		// joining and replacing go through onRequest; sockets only send captions
		if (action?.type !== 'caption') return
		// the socket id is the player id, so mics can't caption as someone else
		action = { ...action, payload: { ...action.payload, playerId: connection.id } }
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

// the app may be served from another origin (a preview, or the native app), and sends no cookies
const CORS_HEADERS = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'POST, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type',
}

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	})
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		if (request.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS })
		const response =
			(await routePartykitRequest(request, env)) || new Response('Not Found', { status: 404 })
		// WebSocket upgrades can't be rebuilt, and don't need CORS
		if (response.status === 101) return response
		const withCors = new Response(response.body, response)
		for (const [key, value] of Object.entries(CORS_HEADERS)) withCors.headers.set(key, value)
		return withCors
	},
} satisfies ExportedHandler<Env>
