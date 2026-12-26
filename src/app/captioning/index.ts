import { webSpeechEngine } from './engines/webSpeech'
import type { CaptionEngine } from './types'

export { captionLanguages, isCaptionLanguage, type CaptionLanguage } from './config'
export type {
	CaptionCallbacks,
	CaptionContext,
	CaptionEngine,
	CaptionSession,
	SpokenCaption,
} from './types'
export { useCaptionEngine } from './useCaptionEngine'

/** The engine this phone captions with. */
export function getCaptionEngine(): CaptionEngine {
	return webSpeechEngine
}
