<script lang="ts">
	let {
		feedback,
		tone,
		opener = ''
	}: {
		feedback: string;
		tone: 'idle' | 'ok' | 'bad';
		opener?: string;
	} = $props();
</script>

{#if feedback}
	<p class={['cdb-feedback', tone === 'ok' ? 'is-ok' : 'is-bad']} role="status">
		{#if tone === 'bad' && opener}
			<span class="cdb-voice">{opener}</span>
		{/if}
		{feedback}
	</p>
{/if}
