import { useSyncExternalStore } from 'react'
import { getCaptionEngine } from './engine'

export type CaptionSupport = 'checking' | 'supported' | 'unsupported'

/** iPhones, iPods and iPads (iPadOS reports itself as a Mac, but with a touch screen). */
export function isAppleMobile(userAgent: string, maxTouchPoints = 0): boolean {
	return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

/**
 * What someone whose browser can't caption should try. Every iPhone browser shares Safari's
 * speech recognition, so switching browser there won't help.
 */
export function captionSupportAdvice(userAgent: string, maxTouchPoints = 0): string {
	return isAppleMobile(userAgent, maxTouchPoints)
		? 'Make sure iOS is up to date and Dictation is turned on in Settings › General › Keyboard, then reload this page.'
		: 'Open this page in Chrome instead.'
}

// support can't change while the page is open
const subscribe = () => () => {}

function getSupport(): CaptionSupport {
	return getCaptionEngine().isSupported() ? 'supported' : 'unsupported'
}

function getAdvice(): string {
	return captionSupportAdvice(navigator.userAgent, navigator.maxTouchPoints)
}

/**
 * Whether this browser can caption, and what to try if not. Support is 'checking' (and advice
 * null) on the server and during hydration, so the server's HTML matches.
 */
export function useCaptionSupport() {
	const support = useSyncExternalStore<CaptionSupport>(subscribe, getSupport, () => 'checking')
	const advice = useSyncExternalStore(subscribe, getAdvice, () => null)
	return { support, advice }
}
