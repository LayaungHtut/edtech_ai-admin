<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		onClose: () => void;
		children: Snippet;
		footer?: Snippet;
		size?: 'md' | 'lg' | 'xl';
	}

	let { open, title, description, onClose, children, footer, size = 'md' }: Props = $props();

	const widthClass = $derived(
		size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg'
	);

	function handleKeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-[1px]"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
	>
		<div
			class="w-full {widthClass} rounded-xl border border-gray-200 bg-white shadow-xl"
			role="dialog"
			aria-modal="true"
			aria-labelledby="modal-title"
		>
			<div class="flex items-start justify-between border-b border-gray-100 px-6 py-4">
				<div>
					<h2 id="modal-title" class="text-base font-semibold text-gray-900">{title}</h2>
					{#if description}
						<p class="mt-0.5 text-sm text-gray-500">{description}</p>
					{/if}
				</div>
				<button
					type="button"
					onclick={onClose}
					class="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
					aria-label="Close dialog"
				>
					✕
				</button>
			</div>
			<div class="max-h-[75vh] overflow-y-auto px-6 py-4">
				{@render children()}
			</div>
			{#if footer}
				<div class="flex items-center justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-6 py-3 rounded-b-xl">
					{@render footer()}
				</div>
			{/if}
		</div>
	</div>
{/if}
