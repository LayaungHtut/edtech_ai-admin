<script lang="ts">
	import { goto } from '$app/navigation';
	import { Layers, ShieldAlert } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Content Audit (Read-Only) — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">Teaching Content (Read-Only Audit)</h1>
			<p class="mt-1 text-sm text-gray-500">
				Admins may inspect published materials for governance only. Lecture uploads and content authoring are exclusively owned by Teachers.
			</p>
		</div>
		<select
			aria-label="Filter by concept"
			value={data.selectedConceptId}
			onchange={(e) => void goto(`/content?conceptId=${e.currentTarget.value}`)}
			class="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
		>
			{#each data.concepts as c (c.id)}
				<option value={c.id}>{c.code} — {c.name}</option>
			{:else}
				<option value="">No concepts available</option>
			{/each}
		</select>
	</div>

	<div class="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
		<ShieldAlert class="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
		<span>
			<strong>Role Boundary Enforced:</strong> Lecture upload and teaching material creation are disabled in Admin. Assign Teachers to classes under <a href="/classrooms" class="font-semibold underline">Classrooms</a> so they can upload and author materials in the Teacher application.
		</span>
	</div>

	{#if data.materials.length === 0}
		<EmptyState
			title="No teaching materials for this concept"
			description="Teacher-authored materials will appear here for read-only audit once created in the Teacher app."
		/>
	{:else}
		<div class="space-y-3">
			{#each data.materials as mat (mat.id)}
				<article class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex items-center gap-2">
							<Layers class="h-4 w-4 text-indigo-600" />
							<h2 class="text-sm font-semibold text-gray-900">{mat.title}</h2>
							<Badge label={mat.teachingMode.replace(/_/g, ' ')} tone="info" />
							<Badge label={mat.sourceScope} tone="neutral" />
							<Badge
								label={mat.status}
								tone={mat.status === 'published' ? 'success' : 'warning'}
							/>
						</div>
						<span class="font-mono text-xs text-gray-500">v{mat.version}</span>
					</div>
					<pre class="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-mono text-xs text-gray-700">{mat.bodyMarkdown}</pre>
				</article>
			{/each}
		</div>
	{/if}
</div>
