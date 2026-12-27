import { useSyncExternalStore } from 'react'
import { getCaptionEngine } from './engine'

export type CaptionSupport = 'checking' | 'supported' | 'unsupported'

/** iPhones, iPods and iPads (iPadOS reports itself as a Mac, but with a touch screen). */
export function isAppleMobile(userAgent: string, maxTouchPoints = 0): boolean {
	return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

/** What to tell someone whose browser can't caption: on iPhone only Safari can, elsewhere Chrome can. */
export function unsupportedBrowserMessage(userAgent: string, maxTouchPoints = 0): string {
	const browser = isAppleMobile(userAgent, maxTouchPoints) ? 'Safari' : 'Chrome'
	return `This browser can't turn speech into captions. To use this phone as a mic, open this page in ${browser}.`
}

// support can't change while the page is open
const subscribe = () => () => {}

function getSupport(): CaptionSupport {
	return getCaptionEngine().isSupported() ? 'supported' : 'unsupported'
}

function getMessage(): string {
	return unsupportedBrowserMessage(navigator.userAgent, navigator.maxTouchPoints)
}

/**
 * Whether this browser can caption. It's 'checking' on the server and during hydration, so the
 * server's HTML matches, then the real answer once in the browser.
 */
export function useCaptionSupport() {
	const support = useSyncExternalStore<CaptionSupport>(subscribe, getSupport, () => 'checking')
	const message = useSyncExternalStore(subscribe, getMessage, () => null)
	return { support, unsupportedMessage: support === 'unsupported' ? message : null }
}
