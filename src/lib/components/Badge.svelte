<script lang="ts">
	import type { Snippet } from 'svelte';

	type Variant = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

	interface Props {
		variant?: Variant;
		label?: string;
		children?: Snippet;
	}

	let { variant = 'neutral', label, children }: Props = $props();

	const styles: Record<Variant, string> = {
		neutral: 'bg-gray-100 text-gray-700 border-gray-200',
		primary: 'bg-indigo-50 text-indigo-700 border-indigo-200',
		success: 'bg-green-50 text-green-700 border-green-200',
		warning: 'bg-amber-50 text-amber-800 border-amber-200',
		error: 'bg-red-50 text-red-700 border-red-200'
	};

	const dots: Record<Variant, string> = {
		neutral: 'bg-gray-400',
		primary: 'bg-indigo-600',
		success: 'bg-green-600',
		warning: 'bg-amber-500',
		error: 'bg-red-600'
	};
</script>

<span
	class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium {styles[
		variant
	]}"
>
	<span class="h-1.5 w-1.5 rounded-full {dots[variant]}" aria-hidden="true"></span>
	{#if children}
		{@render children()}
	{:else}
		{label}
	{/if}
</span>
