import { useSyncExternalStore } from 'react'
import { getCaptionEngine } from './engine'

export type CaptionSupport = 'checking' | 'supported' | 'unsupported'

// support can't change while the page is open
const subscribe = () => () => {}

function getSupport(): CaptionSupport {
	return getCaptionEngine().isSupported() ? 'supported' : 'unsupported'
}

/**
 * Whether this browser can caption, asked of the browser itself rather than looked up from a
 * list, since browsers add and drop speech recognition. It's 'checking' on the server and during
 * hydration, so the server's HTML matches.
 */
export function useCaptionSupport(): CaptionSupport {
	return useSyncExternalStore<CaptionSupport>(subscribe, getSupport, () => 'checking')
}
