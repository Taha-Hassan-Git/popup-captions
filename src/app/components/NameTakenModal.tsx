import classNames from 'classnames'
import { useId, useState } from 'react'
import { isSameName } from '../../../room-logic/names'
import type { NameTakenResponse } from '../../../room-logic/types'
import { Modal } from './Modal'
import { pillButton, pillPrimary, pillSecondary } from './pillButton'

/**
 * Asks a mic what to do when the room already has a speaker with their name, as file managers
 * do when a file with the same name exists.
 */
export function NameTakenModal({
	nameTaken,
	pending,
	onReplace,
	onKeepBoth,
	onRename,
	onClose,
}: {
	nameTaken: NameTakenResponse
	pending: boolean
	onReplace: () => void
	onKeepBoth: () => void
	onRename: (name: string) => void
	onClose: () => void
}) {
	const { name, connected, speakerNames } = nameTaken
	const [renaming, setRenaming] = useState(false)

	const replaceButton = (
		<button
			key="replace"
			type="button"
			disabled={pending}
			onClick={onReplace}
			className={classNames(pillButton, connected ? pillSecondary : pillPrimary)}
		>
			Replace the other {name}
		</button>
	)
	const keepBothButton = (
		<button
			key="keep-both"
			type="button"
			disabled={pending}
			onClick={onKeepBoth}
			className={classNames(pillButton, connected ? pillPrimary : pillSecondary)}
		>
			Keep both
		</button>
	)
	const renameButton = (
		<button
			key="rename"
			type="button"
			disabled={pending}
			onClick={() => setRenaming(true)}
			className={classNames(pillButton, pillSecondary)}
		>
			Change my name
		</button>
	)

	return (
		<Modal
			title={`This room already has a speaker named ${name}`}
			open
			onOpenChange={(open) => !open && onClose()}
		>
			{renaming ? (
				<RenameForm
					speakerNames={speakerNames}
					pending={pending}
					onRename={onRename}
					onBack={() => setRenaming(false)}
				/>
			) : (
				<div className="flex flex-col gap-5">
					<p className="text-sm leading-relaxed text-gray-600">
						{connected ? (
							<>
								<span className="font-semibold text-gray-900">
									{name} has the room open right now
								</span>
								, so this is probably someone else. Only replace them if it’s you on another phone
								or browser.
							</>
						) : (
							<>
								If that’s you on another phone or browser, replace it to carry on from here. Your
								earlier captions stay.
							</>
						)}
					</p>
					<div className="flex flex-col gap-2">
						{connected
							? [keepBothButton, renameButton, replaceButton]
							: [replaceButton, keepBothButton, renameButton]}
					</div>
				</div>
			)}
		</Modal>
	)
}

function RenameForm({
	speakerNames,
	pending,
	onRename,
	onBack,
}: {
	speakerNames: string[]
	pending: boolean
	onRename: (name: string) => void
	onBack: () => void
}) {
	const inputId = useId()
	const errorId = useId()
	const [newName, setNewName] = useState('')
	const trimmed = newName.trim()
	const clash = trimmed ? speakerNames.find((taken) => isSameName(taken, trimmed)) : undefined

	return (
		<form
			className="flex flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault()
				// the outer join form must not submit too
				event.stopPropagation()
				if (trimmed && !clash) onRename(trimmed)
			}}
		>
			<div className="flex flex-col gap-1.5">
				<label htmlFor={inputId} className="text-sm font-medium text-gray-900">
					Your new name
				</label>
				<input
					id={inputId}
					autoFocus
					value={newName}
					onChange={(event) => setNewName(event.target.value)}
					aria-invalid={!!clash}
					aria-describedby={clash ? errorId : undefined}
					className={classNames(
						'w-full rounded-xl border p-2.5 text-base focus:outline-none focus:ring-2',
						clash ? 'border-red-300 focus:ring-red-400' : 'border-gray-200 focus:ring-gray-400'
					)}
				/>
				{clash && (
					<p id={errorId} className="text-sm text-red-600">
						Someone in this room is already called {clash}.
					</p>
				)}
			</div>
			<div className="flex flex-col gap-2">
				<button
					type="submit"
					disabled={!trimmed || !!clash || pending}
					className={classNames(pillButton, pillPrimary)}
				>
					{trimmed && !clash ? `Join as ${trimmed}` : 'Join'}
				</button>
				<button type="button" onClick={onBack} className={classNames(pillButton, pillSecondary)}>
					Back
				</button>
			</div>
		</form>
	)
}
