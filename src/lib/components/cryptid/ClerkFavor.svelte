<script lang="ts">
	import type { HintTiers } from '$lib/cryptid/types';

	let { hints, tier }: { hints: HintTiers; tier: number } = $props();
</script>

{#if tier >= 1}
	<p class="cdb-note">
		<span class="cdb-kicker">Favor 1 of 3</span>
		The clerk looks up. A small favor.
		{hints.nudge}
	</p>
{/if}
{#if tier >= 2}
	<p class="cdb-note">
		<span class="cdb-kicker">Favor 2 of 3</span>
		The clerk writes a little more.
		{hints.pattern}
	</p>
{/if}
{#if tier >= 3}
	<div class="cdb-note">
		<span class="cdb-kicker">Favor 3 of 3</span>
		The clerk slides the form across. The blanks are yours.
		<pre class="cdb-example__sql">{hints.skeleton}</pre>
	</div>
{/if}
