import { useCallback, useSyncExternalStore } from 'react'
import { captionConfig, captionEngineIds, type CaptionEngineId } from './config'

const STORAGE_KEY = 'popup:caption-engine'
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
	listeners.add(listener)
	window.addEventListener('storage', listener)
	return () => {
		listeners.delete(listener)
		window.removeEventListener('storage', listener)
	}
}

function getChoice(): CaptionEngineId {
	if (!captionConfig.canChooseEngine) return captionConfig.defaultEngine
	const stored = localStorage.getItem(STORAGE_KEY)
	return captionEngineIds.find((id) => id === stored) ?? captionConfig.defaultEngine
}

/** This phone's chosen caption engine, remembered across reloads. */
export function useCaptionEngineChoice() {
	const engineId = useSyncExternalStore(subscribe, getChoice, () => captionConfig.defaultEngine)
	const setEngineId = useCallback((id: CaptionEngineId) => {
		localStorage.setItem(STORAGE_KEY, id)
		listeners.forEach((listener) => listener())
	}, [])
	return [engineId, setEngineId] as const
}
