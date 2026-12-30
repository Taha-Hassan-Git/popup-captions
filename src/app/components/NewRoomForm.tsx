'use client'
import classNames from 'classnames'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { isRole, NameTakenResponse, Role, roles, RoomFormInfo } from '../../../room-logic/types'
import { useCaptionSupport } from '../captioning'
import { usePlayerId } from '../hooks/usePlayerId'
import { generateRoomId } from '../utils/generateRoomId'
import { getJoinUrl } from '../utils/inviteUrl'
import { joinRoom } from '../utils/joinRoom'
import { Button } from './Button'
import { CaptionSupportModal } from './CaptionSupportModal'
import { Input } from './Input'
import { RedMessage } from './Message'
import { NameTakenModal } from './NameTakenModal'
import { Panel } from './Panel'
import { RoleIcon, roleLabels } from './RoomScreen'

type JoinFormData = { roomId: string; playerName: string; role: Role | null }

const defaultFormData: JoinFormData = { roomId: '', playerName: '', role: null }

const roleDescriptions: Record<Role, string> = {
	mic: 'This phone listens and sends captions',
	audience: 'This phone just shows the captions',
}

const placeHolderRoomId = generateRoomId()

export default function NewRoomForm() {
	const searchParams = useSearchParams()
	const errorMessage = searchParams.get('error')
	const [expiredError, setExpiredError] = useState<string | null>(null)
	const showErrorMessage = !!errorMessage && errorMessage !== expiredError
	const [formData, setFormData] = useState<JoinFormData>(defaultFormData)
	const [showJoinExisting, setShowJoinExisting] = useState<boolean | undefined>(undefined)
	const playerId = usePlayerId()
	const needsName = formData.role === 'mic'
	const { support: captionSupport } = useCaptionSupport()
	const [supportModalOpen, setSupportModalOpen] = useState(false)
	// mics are blocked until we know this browser can caption; audience phones never are
	const micBlocked = formData.role === 'mic' && captionSupport !== 'supported'
	const micUnsupported = formData.role === 'mic' && captionSupport === 'unsupported'

	function chooseRole(role: Role) {
		setFormData((prev) => ({ ...prev, role }))
		if (role === 'mic' && captionSupport === 'unsupported') setSupportModalOpen(true)
	}
	const router = useRouter()
	const [submitting, setSubmitting] = useState(false)
	const [submitError, setSubmitError] = useState<string | null>(null)
	const [nameTaken, setNameTaken] = useState<{
		response: NameTakenResponse
		roomId: string
	} | null>(null)
	const isSubmitDisabled =
		submitting ||
		!formData.role ||
		micBlocked ||
		(needsName && !formData.playerName.trim()) ||
		(showJoinExisting && !formData.roomId)

	useEffect(() => {
		if (errorMessage) {
			const timer = setTimeout(() => {
				setExpiredError(errorMessage)
			}, 5000)
			return () => clearTimeout(timer)
		}
	}, [errorMessage])

	// a roomId in the query params means they came via a qr code or a copied link; a copied link
	// (see CaptionSupportModal) can also carry their role and name
	const qrRoomId = searchParams.get('roomId')
	const linkRole = searchParams.get('role')
	const linkName = searchParams.get('name')
	// the id of the mic a copied link takes over, so it joins as that speaker without asking
	const linkReplaces = searchParams.get('replaces')
	const linkKey = [qrRoomId, linkRole, linkName].join('\n')
	const [prevLinkKey, setPrevLinkKey] = useState<string | null>(null)
	if (linkKey !== prevLinkKey) {
		setPrevLinkKey(linkKey)
		if (qrRoomId) {
			setFormData((prev) => ({ ...prev, roomId: qrRoomId }))
			setShowJoinExisting(true)
		} else if (isRole(linkRole)) {
			// a link with a role but no room was copied while creating one
			setShowJoinExisting(false)
		}
		if (isRole(linkRole)) setFormData((prev) => ({ ...prev, role: linkRole }))
		if (linkName) setFormData((prev) => ({ ...prev, playerName: linkName }))
	}

	async function submit(overrides: Partial<RoomFormInfo> = {}) {
		if (!formData.role) return
		const typedRoomId = showJoinExisting ? (qrRoomId ?? formData.roomId).trim() : ''
		const roomId = nameTaken?.roomId ?? (typedRoomId || generateRoomId())
		setSubmitting(true)
		setSubmitError(null)
		const result = await joinRoom({
			roomId,
			playerName: formData.playerName,
			playerId,
			role: formData.role,
			onNameTaken: 'ask',
			replaces: linkReplaces ?? undefined,
			...overrides,
		})
		if (result.status === 'joined') {
			// stays 'submitting' while the room loads
			router.push(`/room/${encodeURIComponent(result.room.roomId)}`)
			return
		}
		setSubmitting(false)
		if (result.status === 'name-taken') {
			setNameTaken({ response: result.nameTaken, roomId })
		} else {
			setNameTaken(null)
			setSubmitError(result.message)
		}
	}

	if (showJoinExisting === undefined) {
		return (
			<div className="w-full flex flex-col items-center">
				{
					//disappears after 5 seconds
					showErrorMessage && <RedMessage message={errorMessage || 'Something went wrong'} />
				}
				<Panel className="flex flex-col gap-5 mt-5">
					<Button
						variant="primary"
						onClick={() => {
							setShowJoinExisting(false)
						}}
					>
						Create new room
					</Button>
					<Button
						variant="primary"
						onClick={() => {
							setShowJoinExisting(true)
						}}
					>
						Join existing room
					</Button>
				</Panel>
			</div>
		)
	}
	return (
		<form
			className="w-full flex justify-center items-center"
			onSubmit={(event) => {
				event.preventDefault()
				if (!isSubmitDisabled) void submit()
			}}
		>
			<Panel className="!p-0 mt-5">
				{!qrRoomId && (
					<div className="flex w-full">
						<Button
							variant={showJoinExisting ? 'secondary' : 'disabled'}
							className="flex-1 px-2 rounded-tl-md rounded-r-none rounded-none bg-gray-100 disabled:bg-white disabled:text-gray-800"
							disabled={showJoinExisting}
							onClick={() => setShowJoinExisting(true)}
						>
							Join existing room
						</Button>
						<Button
							variant={!showJoinExisting ? 'secondary' : 'disabled'}
							className="flex-1 px-2 rounded-tr-md rounded-l-none rounded-none bg-gray-100 disabled:bg-white disabled:text-gray-800"
							disabled={!showJoinExisting}
							onClick={() => setShowJoinExisting(false)}
						>
							Create new room
						</Button>
					</div>
				)}
				<div className="p-8 flex flex-col gap-5 w-full">
					{showJoinExisting && (
						<Input
							name={'roomId'}
							type={'text'}
							label={'Room Id:'}
							value={qrRoomId ?? formData.roomId}
							placeholder={placeHolderRoomId}
							readOnly={!!qrRoomId}
							handleChange={(e) => {
								setFormData((prev) => {
									return { ...prev, roomId: e.target.value }
								})
							}}
						/>
					)}

					<fieldset className="flex flex-col gap-2">
						<legend className="mb-2">Use this phone as:</legend>
						{roles.map((role) => (
							<label
								key={role}
								className={classNames(
									'flex items-center gap-3 p-3 border rounded-md cursor-pointer',
									formData.role === role ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
								)}
							>
								<input
									type="radio"
									name="role"
									value={role}
									checked={formData.role === role}
									onChange={() => chooseRole(role)}
									className="sr-only"
								/>
								<RoleIcon role={role} className="w-6 h-6 text-gray-600" />
								<span className="flex flex-col">
									<span className="font-medium">{roleLabels[role]}</span>
									<span className="text-sm text-gray-500">{roleDescriptions[role]}</span>
								</span>
							</label>
						))}
					</fieldset>
					{micUnsupported && (
						<p className="-mt-2 text-sm text-gray-600">
							This browser can’t caption.{' '}
							<button
								type="button"
								onClick={() => setSupportModalOpen(true)}
								className="font-semibold text-gray-900 underline underline-offset-2"
							>
								See what works
							</button>
						</p>
					)}
					<CaptionSupportModal
						open={supportModalOpen}
						onOpenChange={setSupportModalOpen}
						getLink={() =>
							getJoinUrl({
								roomId: showJoinExisting ? (qrRoomId ?? formData.roomId) : undefined,
								role: 'mic',
								name: formData.playerName,
							})
						}
					/>
					{needsName && (
						<Input
							name={'playerName'}
							type={'text'}
							label={'Your Name:'}
							placeholder={'...what is your name?'}
							value={formData.playerName}
							handleChange={(e) => {
								setFormData((prev) => {
									return { ...prev, playerName: e.target.value }
								})
							}}
						/>
					)}
					{submitError && (
						<p role="alert" className="text-sm text-red-600">
							{submitError}
						</p>
					)}
					<div className="self-center w-full">
						<Button
							disabled={isSubmitDisabled}
							className="disabled:bg-gray-300 disabled:text-gray-800 w-full"
							type="submit"
						>
							{submitting ? 'Joining…' : showJoinExisting ? 'Join Room' : 'Create Room'}
						</Button>
					</div>
				</div>
			</Panel>
			{nameTaken && (
				<NameTakenModal
					key={JSON.stringify(nameTaken.response)}
					nameTaken={nameTaken.response}
					pending={submitting}
					onReplace={() => void submit({ onNameTaken: 'replace' })}
					onKeepBoth={() => void submit({ onNameTaken: 'keep-both' })}
					onRename={(playerName) => {
						setFormData((prev) => ({ ...prev, playerName }))
						void submit({ playerName })
					}}
					onClose={() => setNameTaken(null)}
				/>
			)}
		</form>
	)
}
