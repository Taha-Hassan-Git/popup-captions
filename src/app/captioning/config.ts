/** Languages a mic can transcribe, as BCP 47 tags for speech recognition. */
export const captionLanguages = ['en-US', 'es-MX'] as const
export type CaptionLanguage = (typeof captionLanguages)[number]

export function isCaptionLanguage(value: unknown): value is CaptionLanguage {
	return captionLanguages.includes(value as CaptionLanguage)
}
