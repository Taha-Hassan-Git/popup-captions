import classNames from 'classnames'
import { useState } from 'react'
import { useActiveRoom, useLocalPlayer } from '../hooks/useRoomState'
import { getJoinUrl } from '../utils/inviteUrl'
import { Modal } from './Modal'
import { pillButton, pillPrimary, pillSecondary } from './pillButton'

/** Tells a mic it was replaced from another device; this one carries on showing captions. */
export function ReplacedNotice() {
	const { roomState } = useActiveRoom()
	const localPlayer = useLocalPlayer()
	const [speakerName, setSpeakerName] = useState<string | null>(null)
	const [dismissed, setDismissed] = useState(false)

	if (localPlayer?.role === 'mic' && localPlayer.name !== speakerName) {
		setSpeakerName(localPlayer.name)
		setDismissed(false)
	}
	// a phone that never joined has no player either, so only a speaker that disappears was replaced
	const replaced = speakerName !== null && !localPlayer
	if (!replaced) return null

	return (
		<Modal
			title={`Another device took over as ${speakerName}`}
			open={!dismissed}
			onOpenChange={(open) => setDismissed(!open)}
		>
			<div className="flex flex-col gap-5">
				<p className="text-sm leading-relaxed text-gray-600">
					{speakerName}’s captions now come from another phone or browser. This one will keep
					showing captions, but won’t send any.
				</p>
				<div className="flex flex-col gap-2">
					<button
						type="button"
						onClick={() => setDismissed(true)}
						className={classNames(pillButton, pillPrimary)}
					>
						OK
					</button>
					<a
						href={getJoinUrl({ roomId: roomState.roomId, role: 'mic', name: speakerName })}
						className={classNames(pillButton, pillSecondary)}
					>
						Speak from this device again
					</a>
				</div>
			</div>
		</Modal>
	)
}
