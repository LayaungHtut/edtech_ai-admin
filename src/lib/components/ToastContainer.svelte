<script lang="ts">
	import { toasts, type ToastType } from './toast.svelte';

	const styles: Record<ToastType, string> = {
		success: 'border-green-200 bg-green-50 text-green-900',
		error: 'border-red-200 bg-red-50 text-red-900',
		warning: 'border-amber-200 bg-amber-50 text-amber-900',
		info: 'border-indigo-200 bg-indigo-50 text-indigo-900'
	};
</script>

<div
	class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
	aria-live="polite"
>
	{#each toasts.items as toast (toast.id)}
		<div
			class="pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 shadow-lg {styles[
				toast.type
			]}"
			role="status"
		>
			<div class="min-w-0">
				<p class="text-sm font-semibold">{toast.title}</p>
				{#if toast.description}
					<p class="mt-0.5 text-xs opacity-85">{toast.description}</p>
				{/if}
			</div>
			<button
				type="button"
				onclick={() => toasts.dismiss(toast.id)}
				class="rounded p-1 text-xs opacity-70 hover:opacity-100"
				aria-label="Dismiss notification"
			>
				✕
			</button>
		</div>
	{/each}
</div>
