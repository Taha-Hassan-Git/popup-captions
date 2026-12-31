import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CaptionContext, CaptionEngine, CaptionSession, SpokenCaption } from './types'

/** Runs any CaptionEngine and exposes its state to React. */
export function useCaptionEngine(
	engine: CaptionEngine,
	context: CaptionContext,
	onCaption: (caption: SpokenCaption) => void
) {
	const supported = useMemo(() => engine.isSupported(), [engine])
	const [session, setSession] = useState<CaptionSession | null>(null)
	const [starting, setStarting] = useState(false)
	const [error, setError] = useState<{
		engine: CaptionEngine
		message: string
		browserUnsupported: boolean
	} | null>(null)
	const sessionRef = useRef<CaptionSession | null>(null)
	const startingRef = useRef(false)
	const mountedRef = useRef(true)
	const onCaptionRef = useRef(onCaption)
	const contextRef = useRef(context)

	useEffect(() => {
		onCaptionRef.current = onCaption
		contextRef.current = context
	}, [onCaption, context])

	const start = useCallback(async () => {
		if (sessionRef.current || startingRef.current) return
		startingRef.current = true
		setStarting(true)
		setError(null)
		const reportError = (message: string, options?: { browserUnsupported?: boolean }) =>
			setError({ engine, message, browserUnsupported: !!options?.browserUnsupported })

		let ended = false
		try {
			const newSession = await engine.start(
				{
					onCaption: (caption) => onCaptionRef.current(caption),
					onError: reportError,
					onEnd: () => {
						ended = true
						sessionRef.current = null
						setSession(null)
					},
				},
				contextRef.current
			)
			if (!mountedRef.current) {
				newSession.stop()
			} else if (!ended) {
				sessionRef.current = newSession
				setSession(newSession)
			}
		} catch (err) {
			reportError(err instanceof Error ? err.message : 'Could not start captioning.')
		} finally {
			startingRef.current = false
			setStarting(false)
		}
	}, [engine])

	const stop = useCallback(() => {
		sessionRef.current?.stop()
	}, [])

	// switch a running session to the new language
	useEffect(() => {
		sessionRef.current?.setLanguage?.(context.language)
	}, [context.language])

	useEffect(() => {
		mountedRef.current = true
		return () => {
			mountedRef.current = false
			sessionRef.current?.stop()
		}
	}, [])

	return {
		supported,
		listening: session !== null,
		starting,
		status: session?.status ?? null,
		debugInfo: session?.debugInfo ?? null,
		error: error?.engine === engine ? error.message : null,
		/** This browser can't caption: it lacks the feature, or it has it but it doesn't work. */
		browserUnsupported: !supported || (error?.engine === engine && error.browserUnsupported),
		start,
		stop,
	}
}
