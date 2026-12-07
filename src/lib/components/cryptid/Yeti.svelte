<script lang="ts">
	import type { YetiMood } from '$lib/cryptid/types';

	let { mood }: { mood: YetiMood } = $props();
</script>

<svg class="cdb-yeti" viewBox="0 0 120 140" aria-hidden="true">
	<ellipse class="cdb-yeti__body" cx="60" cy="98" rx="38" ry="34" />
	<circle class="cdb-yeti__body" cx="60" cy="50" r="30" />
	<ellipse class="cdb-yeti__body" cx="28" cy="52" rx="10" ry="14" />
	<ellipse class="cdb-yeti__body" cx="92" cy="52" rx="10" ry="14" />
	<ellipse class="cdb-yeti__muzzle" cx="60" cy="58" rx="16" ry="12" />
	{#if mood === 'pleased'}
		<path class="cdb-yeti__ink" d="M44 46h8" />
		<path class="cdb-yeti__ink" d="M68 46h8" />
		<path class="cdb-yeti__ink" d="M46 66c5 8 23 8 28 0" />
	{:else if mood === 'confused'}
		<path class="cdb-yeti__ink" d="M42 44h10" />
		<path class="cdb-yeti__ink" d="M70 50h10" />
		<path class="cdb-yeti__ink" d="M46 70c8 -6 18 6 28 -4" />
		<path class="cdb-yeti__ink" d="M96 28c6 2 8 8 4 12" />
	{:else}
		<path class="cdb-yeti__ink" d="M44 48h8" />
		<path class="cdb-yeti__ink" d="M68 48h8" />
		<path class="cdb-yeti__ink" d="M48 68h24" />
	{/if}
</svg>
