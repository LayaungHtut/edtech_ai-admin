<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { FileUp, CheckCircle2, XCircle, UploadCloud } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Curriculum Import Engine — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-semibold text-gray-900">Curriculum Import Engine</h1>
		<p class="mt-1 text-sm text-gray-500">
			Review-first document import for validated PDF, DOCX, and TXT files. Extracted items are never auto-published.
		</p>
	</div>

	{#if form?.error}
		<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.message}
		<div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{form.message}</div>
	{/if}

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
		<!-- Upload Form -->
		<form
			method="POST"
			action="?/upload"
			enctype="multipart/form-data"
			{@attach enhance()}
			class="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs"
		>
			<div class="flex items-center gap-2">
				<UploadCloud class="h-4 w-4 text-indigo-600" />
				<h2 class="text-sm font-semibold text-gray-900">Upload Source Document</h2>
			</div>
			<div>
				<label for="targetCurriculumId" class="mb-1 block text-xs font-medium text-gray-700">Target Curriculum (Optional)</label>
				<select id="targetCurriculumId" name="targetCurriculumId" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					<option value="">Unassigned</option>
					{#each data.curricula as c (c.id)}
						<option value={c.id}>{c.code} — {c.name}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="document" class="mb-1 block text-xs font-medium text-gray-700">Document (.pdf, .docx, .txt — max 20 MB)</label>
				<input
					id="document"
					name="document"
					type="file"
					accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
					required
					class="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
				/>
			</div>
			<button type="submit" class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
				<FileUp class="h-4 w-4" />
				Validate, Extract &amp; Stage for Review
			</button>

			<!-- Recent Imports -->
			<div class="border-t border-gray-100 pt-4">
				<h3 class="mb-2 text-xs font-semibold tracking-wider text-gray-500 uppercase">Recent Imports</h3>
				<div class="space-y-1.5">
					{#each data.imports as imp (imp.id)}
						<button
							type="button"
							onclick={() => void goto(`/imports?importId=${imp.id}`)}
							class="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition {data.activeImportId === imp.id
								? 'border-indigo-300 bg-indigo-50/70'
								: 'border-gray-100 hover:bg-gray-50'}"
						>
							<div class="min-w-0">
								<div class="truncate font-medium text-gray-900">{imp.fileName}</div>
								<div class="font-mono text-[11px] text-gray-500">{imp.fileExtension.toUpperCase()} &bull; {Math.ceil(imp.sizeBytes / 1024)} KB</div>
							</div>
							<Badge
								label={imp.status.replace('_', ' ')}
								tone={imp.status === 'failed' ? 'danger' : imp.status === 'approved' ? 'success' : 'warning'}
							/>
						</button>
					{:else}
						<p class="text-xs text-gray-500">No document imports yet.</p>
					{/each}
				</div>
			</div>
		</form>

		<!-- Human Review Queue -->
		<div class="space-y-4 lg:col-span-2">
			<div class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 class="text-sm font-semibold text-gray-900">Human Review Queue ({data.reviewItems.length} items)</h2>
						<p class="mt-0.5 text-xs text-gray-500">
							Inspect source references, optionally edit JSON payloads, and approve or publish into canonical curriculum tables.
						</p>
					</div>
					{#if data.activeImportId}
						<form method="POST" action="?/analyzeWithAI" {@attach enhance()}>
							<input type="hidden" name="importId" value={data.activeImportId} />
							<button type="submit" class="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100">
								Run AI Proposal Assist
							</button>
						</form>
					{/if}
				</div>

				{#if data.reviewItems.length === 0}
					<div class="mt-4">
						<EmptyState
							title="No review items staged"
							description="Upload a PDF, DOCX, or TXT syllabus on the left to extract candidate chapters, topics, concepts, and learning objectives."
						/>
					</div>
				{:else}
					<div class="mt-4 space-y-4">
						{#each data.reviewItems as item (item.id)}
							<form method="POST" action="?/reviewItem" {@attach enhance()} class="rounded-lg border border-gray-200 p-4">
								<input type="hidden" name="itemId" value={item.id} />
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div class="flex items-center gap-2">
										<Badge label={item.itemType.replace('_', ' ')} tone="info" />
										<Badge
											label={item.reviewStatus}
											tone={item.reviewStatus === 'published' || item.reviewStatus === 'approved'
												? 'success'
												: item.reviewStatus === 'rejected'
													? 'danger'
													: 'warning'}
										/>
										<span class="font-mono text-xs text-gray-500">
											Confidence: {Math.round(Number(item.confidenceScore) * 100)}%
										</span>
									</div>
								</div>

								<p class="mt-2 rounded bg-gray-50 px-2.5 py-1.5 font-mono text-[11px] text-gray-600">
									Source: {item.sourceReference}
								</p>

								<textarea
									name="editedPayload"
									rows="3"
									aria-label="Proposed JSON payload"
									class="mt-2 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs"
								>{JSON.stringify(item.editedPayloadJson ?? item.proposedPayloadJson, null, 2)}</textarea>

								<div class="mt-3 flex flex-wrap items-center justify-between gap-2">
									{#if item.itemType === 'concept'}
										<select name="targetTopicId" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
											<option value="">Select Target Topic to Publish…</option>
											{#each data.topics as t (t.id)}
												<option value={t.id}>{t.code} — {t.title}</option>
											{/each}
										</select>
									{:else if item.itemType === 'chapter'}
										<div class="flex flex-wrap gap-1.5">
											<select name="targetSubjectId" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
												<option value="">Target Subject…</option>
												{#each data.subjects as s (s.id)}<option value={s.id}>{s.code} — {s.name}</option>{/each}
											</select>
											<select name="targetLevelId" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
												<option value="">Target Level…</option>
												{#each data.levels as l (l.id)}<option value={l.id}>{l.name}</option>{/each}
											</select>
										</div>
									{:else if item.itemType === 'topic'}
										<select name="targetChapterId" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
											<option value="">Select Target Chapter…</option>
											{#each data.chapters as ch (ch.id)}<option value={ch.id}>{ch.code} — {ch.title}</option>{/each}
										</select>
									{:else if item.itemType === 'learning_objective'}
										<select name="targetConceptId" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
											<option value="">Select Target Concept…</option>
											{#each data.concepts as c (c.id)}<option value={c.id}>{c.code} — {c.name}</option>{/each}
										</select>
									{:else}
										<div></div>
									{/if}

									<div class="flex items-center gap-2">
										<button
											type="submit"
											name="decision"
											value="rejected"
											class="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
										>
											<XCircle class="h-3.5 w-3.5" />
											Reject
										</button>
										<button
											type="submit"
											name="decision"
											value="approved"
											class="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
										>
											<CheckCircle2 class="h-3.5 w-3.5" />
											Approve
										</button>
										{#if ['concept', 'chapter', 'topic', 'learning_objective'].includes(item.itemType)}
											<button
												type="submit"
												name="decision"
												value="published"
												class="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
											>
												Publish to Curriculum
											</button>
										{/if}
									</div>
								</div>
							</form>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	</div>
</div>
