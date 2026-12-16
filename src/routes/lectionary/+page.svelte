<script lang="ts">
	import '$lib/styles/lectionary.css';
	import LectionaryMap from '$lib/components/lectionary/LectionaryMap.svelte';
</script>

<svelte:head>
	<title>Lectionary Map - Daddoo Dev</title>
	<meta
		name="description"
		content="Lectionary Map: which Bible chapters the Mass reads, across Sunday years A, B, and C and weekday years I and II."
	/>
</svelte:head>

<LectionaryMap />
