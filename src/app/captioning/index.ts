import { localModelEngine } from './engines/localModel'
import { webSpeechEngine } from './engines/webSpeech'
import { zoomScribeEngine } from './engines/zoomScribe'
import type { CaptionEngine } from './types'

export {
	captionConfig,
	captionLanguages,
	isCaptionLanguage,
	type CaptionEngineId,
	type CaptionLanguage,
} from './config'
export type {
	CaptionCallbacks,
	CaptionContext,
	CaptionEngine,
	CaptionSession,
	SpokenCaption,
} from './types'
export { useCaptionEngine } from './useCaptionEngine'
export { useCaptionEngineChoice } from './useCaptionEngineChoice'

/** Register new engines here (and add their id to `captionEngineIds`); the first is the fallback. */
export const captionEngines: readonly CaptionEngine[] = [
	webSpeechEngine,
	localModelEngine,
	zoomScribeEngine,
]

export function getCaptionEngine(id: string | null | undefined): CaptionEngine {
	return captionEngines.find((engine) => engine.id === id) ?? captionEngines[0]
}
