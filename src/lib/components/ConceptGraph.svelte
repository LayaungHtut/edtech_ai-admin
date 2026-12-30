<script lang="ts">
	import { onMount } from 'svelte';
	import type { Core, ElementDefinition } from 'cytoscape';

	interface Props {
		nodes: ElementDefinition[];
		edges: ElementDefinition[];
		height?: string;
		onSelectNode?: (nodeId: string) => void;
	}

	let { nodes, edges, height = '480px', onSelectNode }: Props = $props();

	let container = $state<HTMLDivElement | null>(null);
	let cy = $state<Core | null>(null);

	const EDGE_COLORS: Record<string, string> = {
		PREREQUISITE: '#4F46E5',
		PARENT_CHILD: '#16A34A',
		BUILDS_UPON: '#0284C7',
		RELATED_CONCEPT: '#6B7280',
		COMMON_CONFUSION: '#DC2626'
	};

	function renderGraph(instance: Core) {
		instance.elements().remove();
		instance.add([...nodes, ...edges]);
		instance
			.layout({
				name: 'breadthfirst',
				directed: true,
				padding: 28,
				spacingFactor: 1.35,
				animate: false
			})
			.run();
		instance.fit(undefined, 28);
	}

	onMount(() => {
		let disposed = false;

		void (async () => {
			if (!container) return;
			const cytoscapeModule = await import('cytoscape');
			const cytoscape = cytoscapeModule.default;
			if (disposed || !container) return;

			const instance = cytoscape({
				container,
				elements: [...nodes, ...edges],
				style: [
					{
						selector: 'node',
						style: {
							label: 'data(label)',
							'background-color': '#EEF2FF',
							'border-color': '#4F46E5',
							'border-width': 2,
							color: '#111827',
							'font-family': 'Inter, sans-serif',
							'font-size': '11px',
							'font-weight': 600,
							'text-wrap': 'wrap',
							'text-max-width': '130px',
							'text-valign': 'center',
							'text-halign': 'center',
							width: '140px',
							height: '46px',
							shape: 'round-rectangle'
						}
					},
					{
						selector: 'node:selected',
						style: {
							'background-color': '#4F46E5',
							color: '#FFFFFF',
							'border-color': '#312E81'
						}
					},
					{
						selector: 'edge',
						style: {
							width: 2,
							'curve-style': 'bezier',
							'target-arrow-shape': 'triangle',
							'line-color': (ele) => EDGE_COLORS[String(ele.data('relationshipType'))] ?? '#6B7280',
							'target-arrow-color': (ele) =>
								EDGE_COLORS[String(ele.data('relationshipType'))] ?? '#6B7280',
							label: 'data(relationshipType)',
							'font-size': '9px',
							color: '#4B5563',
							'text-background-color': '#FFFFFF',
							'text-background-opacity': 0.85,
							'text-background-padding': '2px'
						}
					}
				],
				layout: {
					name: 'breadthfirst',
					directed: true,
					padding: 28,
					spacingFactor: 1.35
				}
			});

			instance.on('tap', 'node', (evt) => {
				const nodeId = String(evt.target.id());
				onSelectNode?.(nodeId);
			});

			cy = instance;
		})();

		return () => {
			disposed = true;
			cy?.destroy();
			cy = null;
		};
	});

	$effect(() => {
		if (cy && nodes && edges) {
			renderGraph(cy);
		}
	});

	function fitGraph() {
		cy?.fit(undefined, 28);
	}
</script>

<div class="space-y-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-3 text-xs text-gray-600">
			{#each Object.entries(EDGE_COLORS) as [rel, color] (rel)}
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2.5 w-2.5 rounded-full" style="background-color: {color}"></span>
					<span class="font-mono text-[11px]">{rel}</span>
				</span>
			{/each}
		</div>
		<button
			type="button"
			onclick={fitGraph}
			class="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
		>
			Fit to view
		</button>
	</div>

	{#if nodes.length === 0}
		<div
			class="flex items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/50 text-sm text-gray-500"
			style="height: {height}"
		>
			No concepts in this view yet. Add concepts to visualize the concept graph.
		</div>
	{:else}
		<div
			bind:this={container}
			class="rounded-xl border border-gray-200 bg-white"
			style="height: {height}; width: 100%;"
			aria-label="Interactive concept relationship graph"
		></div>
	{/if}
</div>
