<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		Users,
		GraduationCap,
		Shield,
		Building2,
		School,
		BookOpen,
		Layers,
		ClipboardCheck,
		Activity,
		UserPlus,
		UserX
	} from 'lucide-svelte';
	import EChart from '#lib/components/EChart.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { EChartsOption } from 'echarts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function setRange(range: string) {
		void goto(`/?range=${range}`);
	}

	const kpiCards = $derived([
		{ label: 'Students', value: data.kpis.students, icon: GraduationCap, accent: 'text-indigo-600 bg-indigo-50' },
		{ label: 'Teachers', value: data.kpis.teachers, icon: Users, accent: 'text-blue-600 bg-blue-50' },
		{ label: 'Administrators', value: data.kpis.admins, icon: Shield, accent: 'text-violet-600 bg-violet-50' },
		{ label: 'Institutions', value: data.kpis.institutions, icon: Building2, accent: 'text-slate-700 bg-slate-100' },
		{ label: 'Classrooms', value: data.kpis.classrooms, icon: School, accent: 'text-emerald-600 bg-emerald-50' },
		{ label: 'Curricula', value: data.kpis.curricula, icon: BookOpen, accent: 'text-indigo-600 bg-indigo-50' },
		{ label: 'Subjects', value: data.kpis.subjects, icon: Layers, accent: 'text-cyan-700 bg-cyan-50' },
		{ label: 'Concepts', value: data.kpis.concepts, icon: Layers, accent: 'text-indigo-700 bg-indigo-50' },
		{ label: 'Assessments', value: data.kpis.assessments, icon: ClipboardCheck, accent: 'text-amber-700 bg-amber-50' },
		{ label: 'Active Learning Sessions', value: data.kpis.activeSessions, icon: Activity, accent: 'text-green-700 bg-green-50' },
		{ label: `New Registrations (${data.days}d)`, value: data.kpis.newRegistrations, icon: UserPlus, accent: 'text-indigo-600 bg-indigo-50' },
		{ label: 'Suspended Accounts', value: data.kpis.suspendedAccounts, icon: UserX, accent: 'text-red-700 bg-red-50' }
	]);

	const engagementOption = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		legend: { bottom: 0 },
		grid: { top: 20, right: 20, bottom: 40, left: 45 },
		xAxis: {
			type: 'category',
			data: Array.from(
				new Set([
					...data.trends.registrations.map((r) => r.day),
					...data.trends.activity.map((a) => a.day)
				])
			).sort()
		},
		yAxis: { type: 'value' },
		series: [
			{
				name: 'Registrations',
				type: 'bar',
				itemStyle: { color: '#4F46E5', borderRadius: [4, 4, 0, 0] },
				data: Array.from(
					new Set([
						...data.trends.registrations.map((r) => r.day),
						...data.trends.activity.map((a) => a.day)
					])
				)
					.sort()
					.map((day) => data.trends.registrations.find((r) => r.day === day)?.total ?? 0)
			},
			{
				name: 'Learning Events',
				type: 'line',
				smooth: true,
				itemStyle: { color: '#16A34A' },
				data: Array.from(
					new Set([
						...data.trends.registrations.map((r) => r.day),
						...data.trends.activity.map((a) => a.day)
					])
				)
					.sort()
					.map((day) => data.trends.activity.find((a) => a.day === day)?.total ?? 0)
			}
		]
	});

	const aiUsageOption = $derived<EChartsOption>({
		tooltip: { trigger: 'axis' },
		grid: { top: 20, right: 20, bottom: 30, left: 55 },
		xAxis: { type: 'category', data: data.trends.aiUsage.map((a) => a.day) },
		yAxis: { type: 'value' },
		series: [
			{
				name: 'Total Tokens',
				type: 'line',
				smooth: true,
				areaStyle: { color: 'rgba(79, 70, 229, 0.14)' },
				itemStyle: { color: '#4F46E5' },
				data: data.trends.aiUsage.map((a) => a.tokens)
			}
		]
	});

	const masteryOption = $derived<EChartsOption>({
		tooltip: { trigger: 'item' },
		legend: { bottom: 0 },
		series: [
			{
				name: 'Mastery State',
				type: 'pie',
				radius: ['42%', '70%'],
				data: data.trends.masteryBreakdown.map((m) => ({
					name: m.state.replace('_', ' '),
					value: m.total
				}))
			}
		]
	});
</script>

<svelte:head>
	<title>Executive Dashboard — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">Executive Dashboard</h1>
			<p class="mt-1 text-sm text-gray-500">
				Live database-backed platform health, curriculum footprint, learning progress, and AI usage.
			</p>
		</div>
		<div class="inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-2xs" role="group" aria-label="Date range">
			{#each ['7d', '30d', '90d'] as range (range)}
				<button
					type="button"
					onclick={() => setRange(range)}
					class="rounded-md px-3 py-1.5 text-xs font-medium transition {data.range === range
						? 'bg-indigo-600 text-white'
						: 'text-gray-600 hover:bg-gray-100'}"
				>
					Last {range.toUpperCase()}
				</button>
			{/each}
		</div>
	</div>

	<!-- KPI Grid -->
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
		{#each kpiCards as card (card.label)}
			{@const Icon = card.icon}
			<div class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium text-gray-500">{card.label}</span>
					<div class="flex h-8 w-8 items-center justify-center rounded-lg {card.accent}">
						<Icon class="h-4 w-4" />
					</div>
				</div>
				<div class="mt-3 font-mono text-2xl font-semibold text-gray-900">
					{card.value.toLocaleString()}
				</div>
			</div>
		{/each}
	</div>

	<!-- Charts Grid -->
	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="text-sm font-semibold text-gray-900">Registrations &amp; Learning Activity</h2>
			<p class="mb-4 text-xs text-gray-500">Daily new users vs. recorded learning events ({data.days} days)</p>
			{#if data.trends.registrations.length === 0 && data.trends.activity.length === 0}
				<EmptyState
					title="No activity in selected window"
					description="Registrations and learning events will appear here automatically as users interact with the platform."
				/>
			{:else}
				<EChart option={engagementOption} height="280px" />
			{/if}
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="text-sm font-semibold text-gray-900">AI Token Usage Trend</h2>
			<p class="mb-4 text-xs text-gray-500">Aggregated tokens across OpenRouter &amp; Groq ({data.days} days)</p>
			{#if data.trends.aiUsage.length === 0}
				<EmptyState
					title="No AI usage logged yet"
					description="Curriculum extraction, explanations, and feedback calls will be charted here."
				/>
			{:else}
				<EChart option={aiUsageOption} height="280px" />
			{/if}
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="text-sm font-semibold text-gray-900">Concept Mastery Distribution</h2>
			<p class="mb-4 text-xs text-gray-500">Deterministic mastery states across all student-concept pairs</p>
			{#if data.trends.masteryBreakdown.length === 0}
				<EmptyState
					title="No mastery records yet"
					description="Mastery states update deterministically from student assessments and practice."
				/>
			{:else}
				<EChart option={masteryOption} height="260px" />
			{/if}
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="text-sm font-semibold text-gray-900">Assessment Completion Status ({data.days}d)</h2>
			<p class="mb-4 text-xs text-gray-500">Breakdown of recent student assessment attempts</p>
			{#if data.trends.assessmentStatusBreakdown.length === 0}
				<EmptyState
					title="No assessment attempts recorded"
					description="Student assessment completion metrics will populate here."
				/>
			{:else}
				<div class="space-y-3">
					{#each data.trends.assessmentStatusBreakdown as row (row.status)}
						<div class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
							<span class="text-sm font-medium capitalize text-gray-700">{row.status.replace('_', ' ')}</span>
							<span class="font-mono text-sm font-semibold text-gray-900">{row.total}</span>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>
