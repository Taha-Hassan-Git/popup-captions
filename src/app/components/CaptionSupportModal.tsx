import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useCaptionSupport } from '../captioning'
import { Modal } from './Modal'
import { pillButton, pillPrimary } from './pillButton'

/** Tested on real phones; update as more are checked. */
const knownToWork = [
	{ device: 'iPhone and iPad', browsers: 'Safari, Chrome, Firefox or Brave' },
	{ device: 'Android', browsers: 'Chrome or Brave' },
	{ device: 'Computer', browsers: 'Chrome, or Safari on a Mac' },
]
const knownNotToWork = 'Firefox on Android and computers, and Brave on computers.'

/** Shown when this browser can't caption, so this phone can't be a mic. */
export function CaptionSupportModal({
	open,
	onOpenChange,
	getLink,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	/** A link to open in another browser, pre-filled with what this phone has entered so far. */
	getLink: () => string
}) {
	const { advice } = useCaptionSupport()
	const [copied, setCopied] = useState(false)

	useEffect(() => {
		if (!copied) return
		const timer = setTimeout(() => setCopied(false), 2000)
		return () => clearTimeout(timer)
	}, [copied])

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(getLink())
			setCopied(true)
		} catch {
			// clipboard blocked; the person can still copy from the address bar
		}
	}

	return (
		<Modal title="This browser can’t caption" open={open} onOpenChange={onOpenChange}>
			<div className="flex flex-col gap-5 text-sm leading-relaxed text-gray-600">
				<p>
					This browser can’t turn speech into captions, so this phone can’t be a mic here.{' '}
					{advice && <span className="font-semibold text-gray-900">{advice}</span>}
				</p>
				<section aria-labelledby="caption-support-works">
					<h3
						id="caption-support-works"
						className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500"
					>
						Known to work
					</h3>
					<ul className="divide-y divide-gray-100 rounded-2xl bg-gray-50 ring-1 ring-inset ring-gray-900/5">
						{knownToWork.map(({ device, browsers }) => (
							<li key={device} className="flex justify-between gap-4 px-4 py-2.5">
								<span className="font-medium text-gray-900">{device}</span>
								<span className="text-right">{browsers}</span>
							</li>
						))}
					</ul>
				</section>
				<p>
					<span className="font-semibold text-gray-900">Known not to work:</span> {knownNotToWork}
				</p>
				<div className="flex flex-col gap-2">
					<button type="button" onClick={copyLink} className={`${pillButton} ${pillPrimary}`}>
						{copied ? (
							<Check aria-hidden className="size-4" />
						) : (
							<Copy aria-hidden className="size-4" />
						)}
						<span aria-live="polite">
							{copied ? 'Link copied' : 'Copy link for another browser'}
						</span>
					</button>
					<p className="text-center text-xs text-gray-500">
						Paste it into a browser that works and your details will be filled in.
					</p>
				</div>
			</div>
		</Modal>
	)
}
