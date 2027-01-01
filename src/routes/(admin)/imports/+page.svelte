<script lang="ts">
	import { ShieldAlert } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Document Imports (Disabled for Admin) — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-gray-900">Lecture Document Uploads (Teacher-Only)</h1>
		<p class="mt-1 text-sm text-gray-500">
			Administrators cannot upload lecture PDFs, DOCX, or TXT files. Only Teachers own textbook/lecture uploads and teaching content authoring.
		</p>
	</div>

	<div class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
		<ShieldAlert class="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
		<div>
			<div class="font-semibold">Admin Lecture Upload Disabled (403 Enforced)</div>
			<p class="mt-1 text-xs text-red-700">
				Manage schools, teacher/student accounts, grades/subjects, and class assignments in Admin. Teachers upload and prepare lecture materials in the Teacher application.
			</p>
		</div>
	</div>

	{#if data.imports.length > 0}
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<h2 class="mb-3 text-sm font-semibold text-gray-900">Historical Import Audit Log (Read-Only)</h2>
			<div class="space-y-2">
				{#each data.imports as imp (imp.id)}
					<div class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
						<div>
							<span class="font-medium text-gray-900">{imp.fileName}</span>
							<span class="ml-2 font-mono text-gray-500">{imp.fileExtension.toUpperCase()} &bull; {Math.ceil(imp.sizeBytes / 1024)} KB</span>
						</div>
						<Badge label={imp.status.replace('_', ' ')} tone="neutral" />
					</div>
				{/each}
			</div>
		</section>
	{/if}
</div>
