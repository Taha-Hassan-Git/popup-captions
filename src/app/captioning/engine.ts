import { webSpeechEngine } from './engines/webSpeech'
import type { CaptionEngine } from './types'

/** The engine this phone captions with. */
export function getCaptionEngine(): CaptionEngine {
	return webSpeechEngine
}
