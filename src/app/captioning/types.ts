import type { Caption } from '../../../room-logic/types'

/** A caption as produced by an engine; the room adds the speaker. Reuse an id to update a phrase. */
export type SpokenCaption = Omit<Caption, 'playerId'>

export interface CaptionCallbacks {
	onCaption(caption: SpokenCaption): void
	/**
	 * Report a problem to the user. Fatal errors should be followed by `onEnd`. Set
	 * `browserUnsupported` when this browser can't caption at all, so switching browser is the fix.
	 */
	onError(message: string, options?: { browserUnsupported?: boolean }): void
	/** Called exactly once, when the session has fully stopped for any reason. */
	onEnd(): void
}

export interface CaptionSession {
	/** Short description shown while listening, e.g. "on this device". */
	readonly status: string
	/** Extra diagnostic detail, shown on screen in development only. */
	readonly debugInfo?: string
	/** Stop listening; the engine should flush any unfinished phrases as final, then call `onEnd`. */
	stop(): void
	/** Switch language without stopping. Engines without it pick up the new language on their next start. */
	setLanguage?(language: string): void
}

export interface CaptionContext {
	readonly roomId: string
	readonly playerId: string
	/** BCP 47 language to transcribe, e.g. 'en-US'. */
	readonly language: string
}

export interface CaptionEngine {
	readonly id: string
	readonly name: string
	isSupported(): boolean
	/**
	 * Called from a button tap. Anything needing user activation (mic access, speech APIs)
	 * should happen before the first `await`. Rejects if listening can't start.
	 */
	start(callbacks: CaptionCallbacks, context: CaptionContext): Promise<CaptionSession>
}
