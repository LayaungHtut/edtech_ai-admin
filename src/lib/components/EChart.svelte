<script lang="ts">
	import { onMount } from 'svelte';
	import type { ECharts, EChartsOption } from 'echarts';

	interface Props {
		option: EChartsOption;
		height?: string;
		empty?: boolean;
		emptyMessage?: string;
		ariaLabel?: string;
	}

	let {
		option,
		height = '280px',
		empty = false,
		emptyMessage = 'No data available for the selected range.',
		ariaLabel = 'Analytics chart'
	}: Props = $props();

	let container = $state<HTMLDivElement | null>(null);
	let chart = $state<ECharts | null>(null);

	onMount(() => {
		let observer: ResizeObserver | null = null;
		let disposed = false;

		void (async () => {
			if (!container) return;
			const echarts = await import('echarts');
			if (disposed || !container) return;
			const instance = echarts.init(container);
			chart = instance;
			instance.setOption(option);

			observer = new ResizeObserver(() => {
				instance.resize();
			});
			observer.observe(container);
		})();

		return () => {
			disposed = true;
			observer?.disconnect();
			chart?.dispose();
			chart = null;
		};
	});

	$effect(() => {
		if (chart && option) {
			chart.setOption(option, { notMerge: true });
		}
	});
</script>

{#if empty}
	<div
		class="flex items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50/50 text-sm text-gray-500"
		style="height: {height}"
	>
		{emptyMessage}
	</div>
{:else}
	<div bind:this={container} style="height: {height}; width: 100%;" role="img" aria-label={ariaLabel}></div>
{/if}
