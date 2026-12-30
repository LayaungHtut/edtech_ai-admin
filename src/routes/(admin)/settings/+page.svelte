<script lang="ts">
	import { enhance } from '$app/forms';
	import { Lock, Sliders } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Platform Settings — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-gray-900">Platform Settings &amp; Override Precedence</h1>
		<p class="mt-1 text-sm text-gray-500">
			Precedence: <strong>Platform Restriction (locked) &gt; Platform Default &rarr; Classroom Override &rarr; Student Override</strong>.
		</p>
	</div>

	{#if form?.error}
		<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.message}
		<div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{form.message}</div>
	{/if}

	<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
		{#each data.settings as setting (setting.id)}
			{@const isLockedCategory = ['security', 'ai', 'files'].includes(setting.category)}
			<form method="POST" action="?/update" use:enhance class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<input type="hidden" name="key" value={setting.key} />
				<div class="flex items-start justify-between gap-2">
					<div>
						<div class="flex items-center gap-2">
							<Sliders class="h-4 w-4 text-indigo-600" />
							<span class="font-mono text-xs font-semibold text-gray-900">{setting.key}</span>
						</div>
						<p class="mt-1 text-xs text-gray-500">{setting.description ?? ''}</p>
					</div>
					<Badge label={setting.category} tone={isLockedCategory ? 'danger' : 'info'} />
				</div>

				<textarea
					name="valueJson"
					rows="3"
					aria-label={`JSON value for ${setting.key}`}
					class="mt-3 w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs"
				>{JSON.stringify(setting.valueJson, null, 2)}</textarea>

				<div class="mt-3 flex flex-wrap items-center justify-between gap-3">
					<div class="flex items-center gap-4 text-xs text-gray-600">
						{#if isLockedCategory}
							<span class="inline-flex items-center gap-1 font-medium text-red-700">
								<Lock class="h-3.5 w-3.5" />
								Non-overridable Platform Policy
							</span>
						{:else}
							<label class="inline-flex items-center gap-1.5">
								<input type="checkbox" name="allowClassroomOverride" checked={setting.allowClassroomOverride} />
								Classroom Override
							</label>
							<label class="inline-flex items-center gap-1.5">
								<input type="checkbox" name="allowStudentOverride" checked={setting.allowStudentOverride} />
								Student Override
							</label>
						{/if}
					</div>
					<button type="submit" class="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700">
						Save Policy
					</button>
				</div>
			</form>
		{:else}
			<p class="text-sm text-gray-500">No platform settings seeded yet. Run <code>npm run db:bootstrap</code>.</p>
		{/each}
	</div>
</div>
