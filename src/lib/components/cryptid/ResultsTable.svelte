<script lang="ts">
	import type { ResultTable } from '$lib/cryptid/types';

	let { table, caption = 'Query results' }: { table: ResultTable; caption?: string } = $props();
</script>

<div class="cdb-results">
	<p class="cdb-results__count">
		{table.values.length}
		{table.values.length === 1 ? 'row' : 'rows'}
	</p>
	<div class="cdb-results__scroll">
		<table>
			<caption>{caption}</caption>
			<thead>
				<tr>
					{#each table.columns as column, index (`${column}-${index}`)}
						<th scope="col">{column}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each table.values as row, rowIndex (`${rowIndex}-${row.join('|')}`)}
					<tr>
						{#each row as cell, cellIndex (`${rowIndex}-${cellIndex}`)}
							<td>{cell === null ? '' : cell}</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
