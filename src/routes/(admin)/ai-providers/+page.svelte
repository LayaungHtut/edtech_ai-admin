<script lang="ts">
	import { enhance } from '$app/forms';
	import { Cpu, Activity, Plus } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let modalOpen = $state(false);
</script>

<svelte:head>
	<title>AI Providers — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">AI Provider Configuration</h1>
			<p class="mt-1 text-sm text-gray-500">
				Server-side OpenRouter &amp; Groq routing, fallback priorities, daily token limits, and health checks. API keys stay strictly in server environment variables.
			</p>
		</div>
		<button
			type="button"
			onclick={() => (modalOpen = true)}
			class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
		>
			<Plus class="h-4 w-4" />
			Add Model Route
		</button>
	</div>

	<div class="flex flex-wrap gap-3">
		<div class="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs">
			OpenRouter API Key:
			<Badge label={data.envStatus.openrouterConfigured ? 'Configured in ENV' : 'Not Set'} tone={data.envStatus.openrouterConfigured ? 'success' : 'warning'} />
		</div>
		<div class="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs">
			Groq API Key:
			<Badge label={data.envStatus.groqConfigured ? 'Configured in ENV' : 'Not Set'} tone={data.envStatus.groqConfigured ? 'success' : 'warning'} />
		</div>
	</div>

	{#if form?.error}
		<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.message}
		<div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{form.message}</div>
	{/if}

	<!-- Provider Routes Table -->
	<div class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xs">
		<div class="overflow-x-auto">
			<table class="min-w-full divide-y divide-gray-200 text-left text-sm">
				<thead class="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
					<tr>
						<th class="px-4 py-3">Route Name &amp; Model</th>
						<th class="px-4 py-3">Task Purpose</th>
						<th class="px-4 py-3">Priority</th>
						<th class="px-4 py-3">Guardrails</th>
						<th class="px-4 py-3">Health</th>
						<th class="px-4 py-3 text-right">Actions</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-100">
					{#each data.configs as cfg (cfg.id)}
						<tr>
							<td class="px-4 py-3">
								<div class="flex items-center gap-2 font-medium text-gray-900">
									<Cpu class="h-4 w-4 text-indigo-600" />
									{cfg.name}
								</div>
								<div class="font-mono text-xs text-gray-500">{cfg.provider} / {cfg.modelId}</div>
							</td>
							<td class="px-4 py-3"><Badge label={cfg.taskPurpose.replace(/_/g, ' ')} tone="info" /></td>
							<td class="px-4 py-3 font-mono text-xs">
								{cfg.isDefault ? 'DEFAULT • ' : ''}#{cfg.fallbackPriority}
							</td>
							<td class="px-4 py-3 font-mono text-xs text-gray-600">
								temp {cfg.temperature} &bull; {cfg.maxTokens} tok &bull; {cfg.dailyTokenLimit.toLocaleString()}/day
							</td>
							<td class="px-4 py-3">
								<Badge
									label={cfg.lastHealthStatus}
									tone={cfg.lastHealthStatus === 'healthy'
										? 'success'
										: cfg.lastHealthStatus === 'degraded'
											? 'warning'
											: cfg.lastHealthStatus === 'unhealthy'
												? 'danger'
												: 'neutral'}
								/>
							</td>
							<td class="px-4 py-3 text-right">
								<div class="inline-flex items-center gap-2">
									<form method="POST" action="?/healthCheck" {@attach enhance()}>
										<input type="hidden" name="id" value={cfg.id} />
										<button type="submit" class="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
											<Activity class="h-3 w-3" />
											Health
										</button>
									</form>
									<form method="POST" action="?/toggleEnabled" {@attach enhance()}>
										<input type="hidden" name="id" value={cfg.id} />
										<input type="hidden" name="isEnabled" value={String(!cfg.isEnabled)} />
										<button type="submit" class="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium {cfg.isEnabled ? 'text-amber-700 hover:bg-amber-50' : 'text-green-700 hover:bg-green-50'}">
											{cfg.isEnabled ? 'Disable' : 'Enable'}
										</button>
									</form>
								</div>
							</td>
						</tr>
					{:else}
						<tr><td colspan="6" class="px-4 py-6 text-center text-xs text-gray-500">No AI provider routes configured.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>

	<!-- Recent AI Usage Logs -->
	<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
		<h2 class="mb-3 text-sm font-semibold text-gray-900">Recent AI Usage Logs</h2>
		{#if data.recentLogs.length === 0}
			<p class="text-xs text-gray-500">No AI invocations recorded yet.</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-gray-100 text-left text-xs">
					<thead class="text-gray-500 uppercase">
						<tr>
							<th class="py-2 pr-3">Time</th>
							<th class="py-2 pr-3">Provider / Model</th>
							<th class="py-2 pr-3">Task</th>
							<th class="py-2 pr-3">Tokens</th>
							<th class="py-2 pr-3">Latency</th>
							<th class="py-2">Status</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-gray-100 font-mono">
						{#each data.recentLogs as log (log.id)}
							<tr>
								<td class="py-2 pr-3 text-gray-500">{new Date(log.createdAt).toLocaleString()}</td>
								<td class="py-2 pr-3 text-gray-900">{log.provider}/{log.modelId}</td>
								<td class="py-2 pr-3 text-gray-600">{log.taskPurpose}</td>
								<td class="py-2 pr-3">{log.totalTokens}</td>
								<td class="py-2 pr-3">{log.latencyMs}ms</td>
								<td class="py-2"><Badge label={log.status} tone={log.status === 'success' ? 'success' : log.status === 'fallback_success' ? 'warning' : 'danger'} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>

<Modal open={modalOpen} title="Add AI Model Route" onClose={() => (modalOpen = false)}>
	<form
		method="POST"
		action="?/createConfig"
		{@attach enhance(() => {
			return async ({ update }) => {
				await update();
				modalOpen = false;
			};
		})}
		class="space-y-3"
	>
		<input name="name" required placeholder="Route Name" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
		<div class="grid grid-cols-2 gap-3">
			<select name="provider" class="rounded-lg border border-gray-300 px-3 py-2 text-sm">
				<option value="openrouter">OpenRouter</option>
				<option value="groq">Groq</option>
			</select>
			<select name="taskPurpose" class="rounded-lg border border-gray-300 px-3 py-2 text-sm">
				<option value="curriculum_extraction">Curriculum Extraction</option>
				<option value="explanation_generation">Explanation Generation</option>
				<option value="question_generation">Question Generation</option>
				<option value="misconception_assistance">Misconception Assistance</option>
				<option value="feedback_generation">Feedback Generation</option>
				<option value="practice_recommendation">Practice Recommendation</option>
				<option value="general">General Fallback</option>
			</select>
		</div>
		<input name="modelId" required placeholder="Model ID (e.g. anthropic/claude-3.5-sonnet)" class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs" />
		<div class="grid grid-cols-3 gap-2">
			<input name="temperature" type="number" step="0.05" value="0.2" placeholder="Temp" class="rounded-lg border border-gray-300 px-2 py-1.5 font-mono text-xs" />
			<input name="maxTokens" type="number" value="2048" placeholder="Max tokens" class="rounded-lg border border-gray-300 px-2 py-1.5 font-mono text-xs" />
			<input name="fallbackPriority" type="number" value="10" placeholder="Priority" class="rounded-lg border border-gray-300 px-2 py-1.5 font-mono text-xs" />
		</div>
		<div class="flex justify-end gap-2 pt-2">
			<button type="button" onclick={() => (modalOpen = false)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm">Cancel</button>
			<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Save Route</button>
		</div>
	</form>
</Modal>
