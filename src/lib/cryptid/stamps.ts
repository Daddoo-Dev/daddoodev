export function noHintsStamp(
	progress: { hintsTracked: boolean; solved: string[]; clerkAsked: string[] },
	levelIds: readonly string[]
): 'hidden' | 'earned' | 'open' {
	if (!progress.hintsTracked) return 'hidden';
	const solvedAll = levelIds.every((id) => progress.solved.includes(id));
	if (solvedAll && progress.clerkAsked.length === 0) return 'earned';
	return 'open';
}
