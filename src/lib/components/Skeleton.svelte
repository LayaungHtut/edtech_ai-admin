<script lang="ts">
	interface Props {
		lines?: number;
		class?: string;
	}

	let { lines = 3, class: className = '' }: Props = $props();
</script>

<div class="animate-pulse space-y-3 {className}" aria-busy="true" aria-label="Loading">
	{#each Array.from({ length: lines }, (_, i) => i) as idx (idx)}
		<div
			class="h-4 rounded bg-gray-200"
			style="width: {idx === lines - 1 ? '65%' : '100%'}"
		></div>
	{/each}
</div>
