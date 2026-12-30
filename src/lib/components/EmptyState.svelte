<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		variant?: 'empty' | 'error';
		action?: Snippet;
	}

	let { title, description, variant = 'empty', action }: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center {variant ===
	'error'
		? 'border-red-200 bg-red-50/40'
		: 'border-gray-200 bg-white'}"
	role={variant === 'error' ? 'alert' : 'status'}
>
	<div
		class="mb-3 flex h-11 w-11 items-center justify-center rounded-full {variant === 'error'
			? 'bg-red-100 text-red-600'
			: 'bg-indigo-50 text-indigo-600'}"
		aria-hidden="true"
	>
		{#if variant === 'error'}
			<span class="text-lg font-bold">!</span>
		{:else}
			<span class="text-lg font-semibold">○</span>
		{/if}
	</div>
	<h3 class="text-sm font-semibold text-gray-900">{title}</h3>
	{#if description}
		<p class="mt-1 max-w-md text-sm text-gray-500">{description}</p>
	{/if}
	{#if action}
		<div class="mt-4">
			{@render action()}
		</div>
	{/if}
</div>
