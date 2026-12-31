<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { Layers, Plus, UploadCloud, AlertTriangle } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let uploadingMedia = $state(false);
	let mediaFeedback = $state<{ type: 'success' | 'error'; text: string } | null>(null);

	async function handleCloudinaryUpload(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		uploadingMedia = true;
		mediaFeedback = null;
		try {
			const signRes = await fetch('/api/media/sign', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ mimeType: file.type, sizeBytes: file.size })
			});
			const signJson = await signRes.json();
			if (!signRes.ok) {
				throw new Error(signJson?.error?.message ?? 'Failed to obtain Cloudinary upload signature.');
			}

			const { apiKey, timestamp, folder, signature, uploadUrl } = signJson.data;
			const formData = new FormData();
			formData.append('file', file);
			formData.append('api_key', apiKey);
			formData.append('timestamp', String(timestamp));
			formData.append('folder', folder);
			formData.append('signature', signature);

			const uploadRes = await fetch(uploadUrl, { method: 'POST', body: formData });
			const uploadJson = await uploadRes.json();
			if (!uploadRes.ok) {
				throw new Error(uploadJson?.error?.message ?? 'Cloudinary upload failed.');
			}

			const saveRes = await fetch('/api/media', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					cloudinaryPublicId: uploadJson.public_id,
					secureUrl: uploadJson.secure_url,
					resourceType: uploadJson.resource_type === 'video' ? 'video' : 'image',
					mimeType: file.type,
					fileName: file.name,
					sizeBytes: file.size,
					width: uploadJson.width ?? null,
					height: uploadJson.height ?? null,
					conceptId: data.selectedConceptId || null
				})
			});
			if (!saveRes.ok) {
				throw new Error('Uploaded to Cloudinary, but failed to persist metadata in PostgreSQL.');
			}

			mediaFeedback = { type: 'success', text: `Uploaded "${file.name}" and registered in PostgreSQL.` };
			await invalidateAll();
		} catch (err) {
			mediaFeedback = {
				type: 'error',
				text: err instanceof Error ? err.message : 'Media upload failed.'
			};
		} finally {
			uploadingMedia = false;
			input.value = '';
		}
	}

	const modes = [
		{ id: 'visuals', label: '1. Visuals' },
		{ id: 'real_life_examples', label: '2. Real-Life Examples' },
		{ id: 'step_by_step', label: '3. Step-by-Step Procedures' },
		{ id: 'derivation', label: '4. Derivation' },
		{ id: 'example_problems', label: '5. Example Problems' }
	] as const;
</script>

<svelte:head>
	<title>5-Mode Educational Content — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">5-Mode Educational Content</h1>
			<p class="mt-1 text-sm text-gray-500">
				Canonical curriculum teaching materials isolated from teacher-authored classroom content.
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

	{#if form?.error}
		<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.message}
		<div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{form.message}</div>
	{/if}

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
		<!-- Create Material Form -->
		<form
			method="POST"
			action="?/createMaterial"
			{@attach enhance()}
			class="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs"
		>
			<div class="flex items-center gap-2">
				<Plus class="h-4 w-4 text-indigo-600" />
				<h2 class="text-sm font-semibold text-gray-900">Author Canonical Material</h2>
			</div>
			<input type="hidden" name="conceptId" value={data.selectedConceptId} />
			<div>
				<label for="teachingMode" class="mb-1 block text-xs font-medium text-gray-700">Teaching Mode</label>
				<select id="teachingMode" name="teachingMode" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					{#each modes as m (m.id)}
						<option value={m.id}>{m.label}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="contentFormat" class="mb-1 block text-xs font-medium text-gray-700">Format</label>
				<select id="contentFormat" name="contentFormat" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					<option value="markdown">Markdown / Text</option>
					<option value="math_latex">Mathematical Expression (LaTeX)</option>
					<option value="worked_example">Worked Example</option>
					<option value="diagram">Diagram / Visual</option>
					<option value="video">Video (Cloudinary)</option>
				</select>
			</div>
			<div>
				<label for="title" class="mb-1 block text-xs font-medium text-gray-700">Title</label>
				<input id="title" name="title" required placeholder="e.g. Visual Balance Scale Model" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
			<div>
				<label for="bodyMarkdown" class="mb-1 block text-xs font-medium text-gray-700">Content Body (Markdown / LaTeX)</label>
				<textarea id="bodyMarkdown" name="bodyMarkdown" rows="6" required class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs"></textarea>
			</div>
			<button
				type="submit"
				disabled={!data.selectedConceptId}
				class="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
			>
				Save Draft &amp; Snapshot Version
			</button>
		</form>

		<!-- 5 Modes Coverage & Materials List -->
		<div class="space-y-4 lg:col-span-2">
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-5">
				{#each modes as m (m.id)}
					<div class="rounded-lg border border-gray-200 bg-white p-3 text-center shadow-2xs">
						<div class="text-[11px] font-medium text-gray-500">{m.label}</div>
						<div class="mt-1 font-mono text-lg font-semibold {data.materials.filter((mat) => mat.teachingMode === m.id).length > 0 ? 'text-indigo-600' : 'text-gray-400'}">
							{data.materials.filter((mat) => mat.teachingMode === m.id).length}
						</div>
					</div>
				{/each}
			</div>

			{#if data.materials.length === 0}
				<EmptyState
					title="No canonical materials for this concept yet"
					description="Author content across the five teaching modes on the left."
				/>
			{:else}
				<div class="space-y-3">
					{#each data.materials as mat (mat.id)}
						<article class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
							<div class="flex flex-wrap items-start justify-between gap-2">
								<div>
									<div class="flex items-center gap-2">
										<Layers class="h-4 w-4 text-indigo-600" />
										<h3 class="text-sm font-semibold text-gray-900">{mat.title}</h3>
										<Badge label={mat.teachingMode.replace(/_/g, ' ')} tone="info" />
										<Badge
											label={mat.status}
											tone={mat.status === 'published' ? 'success' : mat.status === 'archived' ? 'neutral' : 'warning'}
										/>
									</div>
									<p class="mt-1 font-mono text-xs text-gray-500">
										Format: {mat.contentFormat} &bull; Version {mat.version}
									</p>
								</div>
								<div class="flex gap-1.5">
									{#if mat.status !== 'published'}
										<form method="POST" action="?/updateStatus" {@attach enhance()}>
											<input type="hidden" name="id" value={mat.id} />
											<input type="hidden" name="status" value="published" />
											<button type="submit" class="rounded-md bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700">
												Publish
											</button>
										</form>
									{:else}
										<form method="POST" action="?/updateStatus" {@attach enhance()}>
											<input type="hidden" name="id" value={mat.id} />
											<input type="hidden" name="status" value="archived" />
											<button type="submit" class="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
												Archive
											</button>
										</form>
									{/if}
								</div>
							</div>
							<pre class="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-mono text-xs text-gray-700">{mat.bodyMarkdown}</pre>
						</article>
					{/each}
				</div>
			{/if}
		</div>
	</div>

	<!-- Signed Cloudinary Media & Misconception Catalog -->
	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<div class="mb-3 flex items-center justify-between">
				<div class="flex items-center gap-2">
					<UploadCloud class="h-4 w-4 text-indigo-600" />
					<h2 class="text-sm font-semibold text-gray-900">Cloudinary Media Assets ({data.mediaAssets.length})</h2>
				</div>
				<label class="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700">
					{uploadingMedia ? 'Uploading…' : 'Upload Signed Media'}
					<input
						type="file"
						accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm"
						disabled={uploadingMedia}
						onchange={handleCloudinaryUpload}
						class="hidden"
					/>
				</label>
			</div>
			{#if mediaFeedback}
				<div class="mb-3 rounded-lg border px-3 py-2 text-xs {mediaFeedback.type === 'success' ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}">
					{mediaFeedback.text}
				</div>
			{/if}
			<div class="space-y-2">
				{#each data.mediaAssets.slice(0, 6) as asset (asset.id)}
					<div class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
						<div class="min-w-0">
							<a href={asset.secureUrl} target="_blank" rel="noreferrer" class="truncate font-medium text-indigo-600 hover:underline">
								{asset.fileName}
							</a>
							<div class="font-mono text-[11px] text-gray-500">{asset.mimeType} &bull; {Math.ceil(asset.sizeBytes / 1024)} KB</div>
						</div>
						<Badge label={asset.resourceType} tone="neutral" />
					</div>
				{:else}
					<p class="text-xs text-gray-500">No Cloudinary media assets registered yet.</p>
				{/each}
			</div>
		</section>

		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<div class="mb-3 flex items-center gap-2">
				<AlertTriangle class="h-4 w-4 text-amber-600" />
				<h2 class="text-sm font-semibold text-gray-900">Misconception Tags ({data.misconceptionTags.length})</h2>
			</div>
			<form method="POST" action="?/createMisconception" {@attach enhance()} class="mb-4 grid grid-cols-2 gap-2">
				<input type="hidden" name="conceptId" value={data.selectedConceptId} />
				<input name="code" required placeholder="Code (e.g. SIGN-ERR)" class="rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs" />
				<input name="name" required placeholder="Misconception Name" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs" />
				<select name="category" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
					<option value="conceptual">Conceptual</option>
					<option value="procedural">Procedural</option>
					<option value="computational">Computational</option>
					<option value="reading">Reading</option>
					<option value="transfer">Transfer</option>
				</select>
				<select name="severity" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
					<option value="low">Low Severity</option>
					<option value="medium" selected>Medium Severity</option>
					<option value="high">High Severity</option>
				</select>
				<button type="submit" class="col-span-2 rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100">
					Add &amp; Link Misconception Tag
				</button>
			</form>
			<div class="space-y-1.5">
				{#each data.misconceptionTags.slice(0, 6) as tag (tag.id)}
					<div class="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-xs">
						<span><strong class="font-mono text-indigo-600">{tag.code}</strong> — {tag.name}</span>
						<Badge label={tag.severity} tone={tag.severity === 'high' ? 'danger' : tag.severity === 'medium' ? 'warning' : 'neutral'} />
					</div>
				{:else}
					<p class="text-xs text-gray-500">No misconception tags authored yet.</p>
				{/each}
			</div>
		</section>
	</div>
</div>
