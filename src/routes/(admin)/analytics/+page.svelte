<script lang="ts">
	import { goto } from '$app/navigation';
	import { Download } from 'lucide-svelte';
	import EChart from '#lib/components/EChart.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { EChartsOption } from 'echarts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function updateFilters(patch: Partial<typeof data.filters>) {
		const merged = { ...data.filters, ...patch };
		const params = new URLSearchParams();
		if (merged.institutionId) params.set('institutionId', merged.institutionId);
		if (merged.curriculumId) params.set('curriculumId', merged.curriculumId);
		if (merged.subjectId) params.set('subjectId', merged.subjectId);
		if (merged.academicLevelId) params.set('academicLevelId', merged.academicLevelId);
		if (merged.classroomId) params.set('classroomId', merged.classroomId);
		params.set('range', merged.range);
		void goto(`/analytics?${params.toString()}`);
	}

	const masteryBarOption = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		grid: { top: 20, right: 20, bottom: 40, left: 45 },
		xAxis: { type: 'category', data: data.conceptMasteryAvg.map((c) => c.conceptCode) },
		yAxis: { type: 'value', max: 100 },
		series: [
			{
				name: 'Avg Mastery %',
				type: 'bar',
				itemStyle: { color: '#4F46E5', borderRadius: [4, 4, 0, 0] },
				data: data.conceptMasteryAvg.map((c) => c.avgScore)
			}
		]
	});

	const exportHref = $derived(
		`/api/analytics/export?range=${data.filters.range}${data.filters.institutionId ? `&institutionId=${data.filters.institutionId}` : ''}`
	);
</script>

<svelte:head>
	<title>Analytics &amp; Reporting — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">Analytics &amp; Reporting</h1>
			<p class="mt-1 text-sm text-gray-500">
				Multi-dimensional learning progress, misconception frequency, retention health, and AI cost telemetry.
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<select
				aria-label="Filter by institution"
				value={data.filters.institutionId}
				onchange={(e) => updateFilters({ institutionId: e.currentTarget.value })}
				class="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-700"
			>
				<option value="">All Institutions</option>
				{#each data.institutions as inst (inst.id)}
					<option value={inst.id}>{inst.name}</option>
				{/each}
			</select>
			<select
				aria-label="Filter by curriculum"
				value={data.filters.curriculumId}
				onchange={(e) => updateFilters({ curriculumId: e.currentTarget.value })}
				class="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-700"
			>
				<option value="">All Curricula</option>
				{#each data.curricula as curr (curr.id)}
					<option value={curr.id}>{curr.name}</option>
				{/each}
			</select>
			<select
				aria-label="Filter by subject"
				value={data.filters.subjectId}
				onchange={(e) => updateFilters({ subjectId: e.currentTarget.value })}
				class="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-700"
			>
				<option value="">All Subjects</option>
				{#each data.subjects as sub (sub.id)}
					<option value={sub.id}>{sub.name}</option>
				{/each}
			</select>
			<select
				aria-label="Filter by academic level"
				value={data.filters.academicLevelId}
				onchange={(e) => updateFilters({ academicLevelId: e.currentTarget.value })}
				class="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-700"
			>
				<option value="">All Levels</option>
				{#each data.levels as lvl (lvl.id)}
					<option value={lvl.id}>{lvl.name}</option>
				{/each}
			</select>
			<select
				aria-label="Filter by classroom"
				value={data.filters.classroomId}
				onchange={(e) => updateFilters({ classroomId: e.currentTarget.value })}
				class="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-700"
			>
				<option value="">All Classrooms</option>
				{#each data.classrooms as cls (cls.id)}
					<option value={cls.id}>{cls.name}</option>
				{/each}
			</select>
			<select
				aria-label="Date range"
				value={data.filters.range}
				onchange={(e) => updateFilters({ range: e.currentTarget.value })}
				class="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-700"
			>
				<option value="7d">Last 7 Days</option>
				<option value="30d">Last 30 Days</option>
				<option value="90d">Last 90 Days</option>
			</select>
			<a
				href={exportHref}
				class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
			>
				<Download class="h-3.5 w-3.5" />
				Export CSV
			</a>
		</div>
	</div>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="text-sm font-semibold text-gray-900">Average Concept Mastery (%)</h2>
			<p class="mb-4 text-xs text-gray-500">Top active concepts ranked by learner volume</p>
			{#if data.conceptMasteryAvg.length === 0}
				<EmptyState title="No concept mastery data" description="Deterministic mastery scores will chart here as students evaluate concepts." />
			{:else}
				<EChart option={masteryBarOption} height="280px" />
			{/if}
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="text-sm font-semibold text-gray-900">AI Provider Cost &amp; Volume ({data.filters.days}d)</h2>
			<p class="mb-4 text-xs text-gray-500">Aggregated from ai_usage_logs across configured adapters</p>
			{#if data.aiByProvider.length === 0}
				<EmptyState title="No AI usage in period" description="Provider call counts, tokens, and estimated spend appear here." />
			{:else}
				<div class="space-y-3">
					{#each data.aiByProvider as row (row.provider)}
						<div class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 text-sm">
							<div>
								<div class="font-semibold uppercase text-gray-900">{row.provider}</div>
								<div class="font-mono text-xs text-gray-500">{row.calls} calls &bull; {row.tokens.toLocaleString()} tokens</div>
							</div>
							<div class="font-mono font-semibold text-indigo-700">${row.costUsd.toFixed(4)}</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="mb-3 text-sm font-semibold text-gray-900">Top Diagnosed Misconceptions ({data.filters.days}d)</h2>
			{#if data.topMisconceptions.length === 0}
				<p class="text-xs text-gray-500">No misconception records logged in this window.</p>
			{:else}
				<div class="space-y-2">
					{#each data.topMisconceptions as m (m.code)}
						<div class="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-xs">
							<span><strong class="font-mono text-indigo-600">{m.code}</strong> — {m.name}</span>
							<span class="font-mono font-semibold text-gray-900">{m.occurrences}</span>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="mb-3 text-sm font-semibold text-gray-900">Retention Schedule Health</h2>
			{#if data.retentionSummary.length === 0}
				<p class="text-xs text-gray-500">No spaced-repetition schedules active yet.</p>
			{:else}
				<div class="grid grid-cols-2 gap-3">
					{#each data.retentionSummary as r (r.status)}
						<div class="rounded-lg border border-gray-100 bg-gray-50 p-3">
							<div class="text-xs capitalize text-gray-500">{r.status}</div>
							<div class="mt-1 font-mono text-xl font-semibold text-gray-900">{r.total}</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>
