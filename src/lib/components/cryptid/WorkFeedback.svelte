<script lang="ts">
	let {
		feedback,
		tone,
		speaker
	}: {
		feedback: string;
		tone: 'idle' | 'ok' | 'bad';
		speaker: 'clerk' | 'yeti';
	} = $props();
</script>

{#if feedback}
	<p class={['cdb-feedback', tone === 'ok' ? 'is-ok' : 'is-bad']} role="status">
		{#if tone === 'bad'}
			<span class="cdb-kicker">{speaker === 'clerk' ? 'The clerk' : 'The Yeti'}</span>
			<span class="cdb-voice">
				{speaker === 'clerk' ? 'The clerk sets the page down.' : 'The Yeti squints at the page.'}
			</span>
		{/if}
		{feedback}
	</p>
{/if}
