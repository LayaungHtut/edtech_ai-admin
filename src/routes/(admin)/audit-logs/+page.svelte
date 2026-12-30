<script lang="ts">
	import { goto } from '$app/navigation';
	import { ShieldAlert, Search } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let actionFilter = $state('');
	let resourceFilter = $state('');

	$effect(() => {
		actionFilter = data.filters.action;
		resourceFilter = data.filters.resourceType;
	});

	function apply(pageNum = 1) {
		const params = new URLSearchParams();
		if (actionFilter.trim()) params.set('action', actionFilter.trim());
		if (resourceFilter.trim()) params.set('resourceType', resourceFilter.trim());
		params.set('page', String(pageNum));
		void goto(`/audit-logs?${params.toString()}`);
	}
</script>

<svelte:head>
	<title>Audit Logs — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-gray-900">Immutable Audit Logs</h1>
		<p class="mt-1 text-sm text-gray-500">
			Append-only governance and security event trail with automatic secret redaction and correlation IDs.
		</p>
	</div>

	<form
		onsubmit={(e) => {
			e.preventDefault();
			apply(1);
		}}
		class="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-2xs sm:grid-cols-3"
	>
		<div class="relative">
			<Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
			<input
				type="search"
				bind:value={actionFilter}
				placeholder="Filter action (e.g. user.suspended)"
				class="w-full rounded-lg border border-gray-300 py-2 pr-3 pl-9 font-mono text-xs"
			/>
		</div>
		<input
			type="text"
			bind:value={resourceFilter}
			placeholder="Resource type (e.g. user, curriculum, platform_setting)"
			class="rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs"
		/>
		<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700">
			Filter Logs
		</button>
	</form>

	<div class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xs">
		{#if data.logs.length === 0}
			<div class="p-6">
				<EmptyState title="No audit logs matched" description="Governance actions will automatically populate here." />
			</div>
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-gray-200 text-left text-xs">
					<thead class="bg-gray-50 font-medium text-gray-500 uppercase">
						<tr>
							<th class="px-4 py-3">Timestamp (UTC)</th>
							<th class="px-4 py-3">Actor</th>
							<th class="px-4 py-3">Action</th>
							<th class="px-4 py-3">Resource</th>
							<th class="px-4 py-3">Changes (After)</th>
							<th class="px-4 py-3">Correlation ID</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-gray-100 font-mono">
						{#each data.logs as log (log.id)}
							<tr class="hover:bg-gray-50/70">
								<td class="px-4 py-3 whitespace-nowrap text-gray-500">{new Date(log.createdAt).toISOString()}</td>
								<td class="px-4 py-3">
									<div class="text-gray-900">{log.actorEmail ?? 'system'}</div>
									<div class="text-[11px] text-gray-500">{log.actorRole ?? '—'}</div>
								</td>
								<td class="px-4 py-3">
									<span class="inline-flex items-center gap-1 font-semibold text-indigo-700">
										<ShieldAlert class="h-3.5 w-3.5" />
										{log.action}
									</span>
								</td>
								<td class="px-4 py-3">
									<Badge label={log.resourceType} tone="neutral" />
									{#if log.resourceId}
										<div class="mt-0.5 text-[10px] text-gray-400">{log.resourceId.slice(0, 8)}…</div>
									{/if}
								</td>
								<td class="max-w-xs truncate px-4 py-3 text-[11px] text-gray-600">
									{log.afterJson ? JSON.stringify(log.afterJson) : '—'}
								</td>
								<td class="px-4 py-3 text-[11px] text-gray-500">{log.correlationId.slice(0, 12)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<div class="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-xs text-gray-600">
				<span class="font-mono">Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} events)</span>
				<div class="flex gap-2">
					<button type="button" disabled={data.pagination.page <= 1} onclick={() => apply(data.pagination.page - 1)} class="rounded border border-gray-200 px-3 py-1 disabled:opacity-40">Prev</button>
					<button type="button" disabled={data.pagination.page >= data.pagination.totalPages} onclick={() => apply(data.pagination.page + 1)} class="rounded border border-gray-200 px-3 py-1 disabled:opacity-40">Next</button>
				</div>
			</div>
		{/if}
	</div>
</div>
