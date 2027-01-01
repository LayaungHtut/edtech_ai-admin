<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { GitBranch, ShieldCheck, FileText, History, CheckCircle2, XCircle, AlertTriangle } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let activeTab = $state<'configs' | 'models' | 'proposals' | 'history'>('configs');

	const chapterMap = $derived(new Map(data.chapters.map((c) => [c.id, c])));
	const assessmentMap = $derived(new Map(data.assessments.map((a) => [a.id, a])));
	const pendingProposalsCount = $derived(data.proposals.filter((p) => p.status === 'pending').length);
	const linksByNode = $derived.by(() => {
		const map = new Map<string, typeof data.nodeLinks>();
		for (const link of data.nodeLinks) {
			const list = map.get(link.stableNodeId) ?? [];
			list.push(link);
			map.set(link.stableNodeId, list);
		}
		return map;
	});
</script>

<svelte:head>
	<title>Reasoning Workbench &amp; Chapter Stages — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">
				Chapter Learning Flow &amp; Reasoning Governance
			</h1>
			<p class="mt-1 text-sm text-gray-500">
				Canonical Foundation &rarr; Pass &rarr; Maze mappings, versioned mathematical models, source traceability, and Admin proposal approvals.
			</p>
		</div>
		<a
			href="/settings"
			class="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
		>
			<ShieldCheck class="h-4 w-4 text-indigo-600" />
			Manage Platform Threshold &amp; Governance Policies
		</a>
	</div>

	{#if form?.error}
		<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
			{form.error}
		</div>
	{/if}
	{#if form?.message}
		<div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
			{form.message}
		</div>
	{/if}

	<!-- Tabs -->
	<div class="flex flex-wrap gap-2 border-b border-gray-200">
		<button
			type="button"
			onclick={() => (activeTab = 'configs')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'configs'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Foundation &amp; Maze Configs ({data.configs.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'models')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'models'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Models &amp; Sources ({data.models.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'proposals')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'proposals'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Proposal Approvals ({pendingProposalsCount} Pending)
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'history')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'history'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Change History &amp; Rechecks ({data.rechecks.length})
		</button>
	</div>

	{#if activeTab === 'configs'}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			{#if data.canWriteChapterConfig}
				<form
					method="POST"
					action="?/saveChapterConfig"
					{@attach enhance()}
					class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs"
				>
					<h2 class="text-sm font-semibold text-gray-900">Link Chapter Foundation &amp; Maze</h2>
					<p class="text-xs text-gray-500">
						Explicit canonical mapping (never inferred by title or difficulty). Leave pass threshold blank to inherit assessment/platform policy.
					</p>
					<div>
						<label for="chapterId" class="mb-1 block text-xs font-medium text-gray-700">Chapter</label>
						<select id="chapterId" name="chapterId" required class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
							{#each data.chapters as ch (ch.id)}
								<option value={ch.id}>{ch.code} — {ch.title}</option>
							{/each}
						</select>
					</div>
					<div>
						<label for="classroomId" class="mb-1 block text-xs font-medium text-gray-700">Scope (Global Default or Classroom)</label>
						<select id="classroomId" name="classroomId" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
							<option value="">Canonical Curriculum Default</option>
							{#each data.classrooms as cls (cls.id)}
								<option value={cls.id}>{cls.name}</option>
							{/each}
						</select>
					</div>
					<div>
						<label for="foundationAssessmentId" class="mb-1 block text-xs font-medium text-gray-700">Foundation Assessment</label>
						<select id="foundationAssessmentId" name="foundationAssessmentId" required class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
							{#each data.assessments as a (a.id)}
								<option value={a.id}>{a.title} (v{a.version})</option>
							{/each}
						</select>
					</div>
					<div>
						<label for="mazeAssessmentId" class="mb-1 block text-xs font-medium text-gray-700">Maze Assessment (Unlocks After Pass)</label>
						<select id="mazeAssessmentId" name="mazeAssessmentId" required class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
							{#each data.assessments as a (a.id)}
								<option value={a.id}>{a.title} (v{a.version})</option>
							{/each}
						</select>
					</div>
					<div class="grid grid-cols-2 gap-2">
						<div>
							<label for="passThresholdPct" class="mb-1 block text-xs font-medium text-gray-700">Pass % (Optional)</label>
							<input id="passThresholdPct" name="passThresholdPct" type="number" step="0.5" min="0" max="100" placeholder="Policy default" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs" />
						</div>
						<div>
							<label for="maxFoundationAttempts" class="mb-1 block text-xs font-medium text-gray-700">Max Attempts</label>
							<input id="maxFoundationAttempts" name="maxFoundationAttempts" type="number" min="1" placeholder="Policy default" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs" />
						</div>
					</div>
					<div class="grid grid-cols-2 gap-2">
						<div>
							<label for="feedbackReleasePolicy" class="mb-1 block text-xs font-medium text-gray-700">Feedback Policy</label>
							<select id="feedbackReleasePolicy" name="feedbackReleasePolicy" class="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="after_submission">After Submission</option>
								<option value="after_grading">After Grading</option>
								<option value="after_due_date">After Due Date</option>
								<option value="never_keys">Explanations Only (No Keys)</option>
							</select>
						</div>
						<div>
							<label for="foundationChangePolicy" class="mb-1 block text-xs font-medium text-gray-700">On Version Change</label>
							<select id="foundationChangePolicy" name="foundationChangePolicy" class="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="preserve_existing_passes">Preserve Existing Passes</option>
								<option value="invalidate_on_version_bump">Invalidate on Bump</option>
								<option value="reevaluate_on_threshold_increase">Re-evaluate Threshold</option>
							</select>
						</div>
					</div>
					<div class="grid grid-cols-2 gap-2">
						<div>
							<label for="classroomTransferPolicy" class="mb-1 block text-xs font-medium text-gray-700">Classroom Transfer</label>
							<select id="classroomTransferPolicy" name="classroomTransferPolicy" class="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="reverify_target_classroom">Re-verify in Target Room</option>
								<option value="portable_same_curriculum">Portable (Same Curriculum)</option>
							</select>
						</div>
						<div>
							<label for="publicationStatus" class="mb-1 block text-xs font-medium text-gray-700">Status</label>
							<select id="publicationStatus" name="publicationStatus" class="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="draft">Draft</option>
								<option value="published">Published</option>
							</select>
						</div>
					</div>
					<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">
						Save Chapter Stage Config
					</button>
				</form>
			{/if}

			<div class="space-y-3 lg:col-span-2">
				{#if data.configs.length === 0}
					<EmptyState
						title="No chapter Foundation/Maze configs yet"
						description="Link a chapter to its Foundation and Maze assessments to enable governed Student progression."
					/>
				{:else}
					{#each data.configs as cfg (cfg.id)}
						<div class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div>
									<span class="font-mono text-xs font-semibold text-indigo-600">
										{chapterMap.get(cfg.chapterId)?.code ?? cfg.chapterId.slice(0, 8)}
									</span>
									<span class="ml-1.5 text-sm font-semibold text-gray-900">
										{chapterMap.get(cfg.chapterId)?.title ?? 'Chapter'}
									</span>
								</div>
								<div class="flex items-center gap-1.5">
									<Badge label={cfg.classroomId ? 'Classroom Override' : 'Canonical Default'} tone="info" />
									<Badge label={cfg.publicationStatus} tone={cfg.publicationStatus === 'published' ? 'success' : 'warning'} />
								</div>
							</div>
							<div class="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-gray-50 p-3 text-xs sm:grid-cols-2">
								<div>
									<div class="text-gray-500">Foundation Assessment</div>
									<div class="font-medium text-gray-900">
										{assessmentMap.get(cfg.foundationAssessmentId)?.title ?? cfg.foundationAssessmentId}
										<span class="font-mono text-gray-500">(v{cfg.foundationAssessmentVersion})</span>
									</div>
								</div>
								<div>
									<div class="text-gray-500">Maze Assessment</div>
									<div class="font-medium text-gray-900">
										{assessmentMap.get(cfg.mazeAssessmentId)?.title ?? cfg.mazeAssessmentId}
										<span class="font-mono text-gray-500">(v{cfg.mazeAssessmentVersion})</span>
									</div>
								</div>
							</div>
							<div class="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-gray-600">
								<span>Pass: {cfg.passThresholdPct ? `${cfg.passThresholdPct}%` : 'Policy Default'}</span>
								<span>Feedback: {cfg.feedbackReleasePolicy}</span>
								<span>On Change: {cfg.foundationChangePolicy}</span>
								<span>Transfer: {cfg.classroomTransferPolicy}</span>
							</div>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	{:else if activeTab === 'models'}
		<div class="space-y-6">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-2">
					<GitBranch class="h-4 w-4 text-indigo-600" />
					<select
						aria-label="Select reasoning model"
						value={data.activeModelId}
						onchange={(e) => void goto(`/reasoning?modelId=${e.currentTarget.value}`)}
						class="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
					>
						{#each data.models as m (m.id)}
							<option value={m.id}>{m.code} — {m.title} ({m.scope})</option>
						{:else}
							<option value="">No reasoning models registered yet</option>
						{/each}
					</select>
				</div>
				<span class="font-mono text-xs text-gray-500">
					Nodes in active version: {data.activeNodes.length} &bull; Edges: {data.activeEdges.length}
				</span>
			</div>

			{#if data.activeNodes.length === 0}
				<EmptyState
					title="No mathematical model nodes in this version"
					description="Approved mathematical reasoning nodes (Principle, Method, Condition, Constraint, Strategy) will appear here with source locators."
				/>
			{:else}
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					{#each data.activeNodes as node (node.id)}
						<article class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
							<div class="flex items-start justify-between gap-2">
								<div>
									<div class="font-mono text-xs font-semibold text-indigo-600">{node.stableNodeId}</div>
									<h3 class="text-sm font-semibold text-gray-900">{node.title}</h3>
								</div>
								<div class="flex items-center gap-1.5">
									<Badge label={node.kind} tone="info" />
									<Badge label={node.reviewState} tone={node.reviewState === 'approved' ? 'success' : 'warning'} />
								</div>
							</div>
							<p class="mt-2 text-xs text-gray-700">{node.definition}</p>
							{#if node.allowsTerminalClassification}
								<div class="mt-2 inline-flex rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
									Direct Terminal Classification Allowed
								</div>
							{/if}
							{#if node.recognitionPrompt}
								<div class="mt-2 rounded-lg bg-gray-50 p-2.5 text-xs">
									<div class="font-medium text-gray-800">Recognition Prompt:</div>
									<div class="text-gray-600">{node.recognitionPrompt}</div>
								</div>
							{/if}
							<div class="mt-2 font-mono text-[11px] text-gray-500">
								Rev: {node.revisionLabel} &bull; Source refs: {node.sourceRefsJson.length} &bull; Linked Questions: {(linksByNode.get(node.stableNodeId) ?? []).length}
							</div>
							{#if (linksByNode.get(node.stableNodeId) ?? []).length > 0}
								<div class="mt-2 border-t border-gray-100 pt-2">
									<div class="text-[11px] font-semibold text-gray-700">Reverse-Indexed Questions:</div>
									<ul class="mt-1 space-y-1 text-[11px] text-gray-600">
										{#each (linksByNode.get(node.stableNodeId) ?? []).slice(0, 3) as link (link.reportId)}
											<li class="truncate">
												<span class="font-mono text-indigo-600">{link.questionId.slice(0, 8)}…</span> — {link.questionPrompt ?? link.justification}
											</li>
										{/each}
									</ul>
								</div>
							{/if}
						</article>
					{/each}
				</div>
			{/if}

			{#if data.canWriteReasoningModel}
				<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
					<form
						method="POST"
						action="?/createModel"
						{@attach enhance()}
						class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs"
					>
						<h2 class="text-sm font-semibold text-gray-900">Create Draft Reasoning Model</h2>
						<p class="text-xs text-gray-500">
							Creates a new model container with an editable v1 draft. Published global models remain immutable and can only advance via governed proposals.
						</p>
						<div class="grid grid-cols-2 gap-2">
							<input name="code" required placeholder="Code (e.g. MM-G12-CH06)" class="rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs uppercase" />
							<select name="scope" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
								<option value="global">Global (Shared)</option>
								<option value="classroom">Classroom-Scoped</option>
							</select>
						</div>
						<input name="title" required placeholder="Model Title" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs" />
						<textarea name="description" rows="2" placeholder="Model description" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"></textarea>
						<div class="grid grid-cols-2 gap-2">
							<select name="curriculumId" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="">Curriculum (Optional)</option>
								{#each data.curricula as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
							</select>
							<select name="subjectId" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="">Subject (Optional)</option>
								{#each data.subjects as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
							</select>
						</div>
						<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">
							Create Draft Model (v1)
						</button>
					</form>

					<form
						method="POST"
						action="?/upsertDraftNode"
						{@attach enhance()}
						class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs"
					>
						<h2 class="text-sm font-semibold text-gray-900">Create / Edit Draft Node (Single Template)</h2>
						{#if data.activeVersionStatus && data.activeVersionStatus !== 'draft'}
							<p class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
								Active version is <strong>{data.activeVersionStatus}</strong> (immutable). Select a draft model version or submit a proposal to modify a published model.
							</p>
						{/if}
						<input type="hidden" name="modelVersionId" value={data.activeVersionId} />
						<div class="grid grid-cols-2 gap-2">
							<input name="stableNodeId" required placeholder="COUNT-PRINCIPLE-..." class="rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-xs uppercase" />
							<select name="kind" required class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
								<option value="principle">Principle</option>
								<option value="condition">Condition</option>
								<option value="method">Method</option>
								<option value="constraint">Constraint</option>
								<option value="strategy">Strategy</option>
							</select>
						</div>
						<input name="title" required placeholder="Short student-readable title" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs" />
						<textarea name="definition" rows="2" required placeholder="Concise mathematical definition" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"></textarea>
						<div class="grid grid-cols-2 gap-2">
							<textarea name="appliesWhenText" rows="2" placeholder="Applies when (one per line)" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"></textarea>
							<textarea name="doesNotApplyWhenText" rows="2" placeholder="Counterconditions / traps (one per line)" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"></textarea>
						</div>
						<input name="recognitionPrompt" placeholder="Optional recognition prompt" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs" />
						<textarea name="choicesJsonText" rows="2" placeholder="Choices JSON array (optional)" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-[11px]">[]</textarea>
						<div class="grid grid-cols-2 gap-2">
							<select name="sourceLocatorId" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
								<option value="">Supporting Source Locator (Optional)</option>
								{#each data.locators as loc (loc.id)}
									<option value={loc.id}>PDF p.{loc.pdfPageIndex} (p.{loc.printedPageLabel ?? '?'}) — {loc.sectionLabel ?? loc.exerciseLabel ?? loc.itemType}</option>
								{/each}
							</select>
							<input name="changeReason" required placeholder="Evidence-backed change rationale" class="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs" />
						</div>
						<label class="flex items-center gap-2 text-xs text-gray-700">
							<input type="checkbox" name="allowsTerminalClassification" />
							Allow direct terminal classification at this node
						</label>
						<button
							type="submit"
							disabled={!data.activeVersionId || data.activeVersionStatus !== 'draft'}
							class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
						>
							Save Draft Node
						</button>
					</form>
				</div>
			{/if}

			<!-- Canonical Source Documents -->
			<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<div class="mb-3 flex items-center gap-2">
					<FileText class="h-4 w-4 text-indigo-600" />
					<h2 class="text-sm font-semibold text-gray-900">Canonical Source Documents ({data.sources.length})</h2>
				</div>
				{#if data.sources.length === 0}
					<p class="text-xs text-gray-500">No source documents registered yet.</p>
				{:else}
					<div class="space-y-2">
						{#each data.sources as src (src.id)}
							<div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
								<div>
									<span class="font-mono font-semibold text-indigo-700">{src.sourceCode} (rev {src.revision})</span>
									<span class="ml-2 font-medium text-gray-900">{src.title}</span>
									<div class="font-mono text-[11px] text-gray-500">
										{src.originalFilename} &bull; SHA-256: {src.sha256Checksum.slice(0, 16)}… &bull; Publisher: {src.publisher ?? 'Unknown'}
									</div>
								</div>
								<div class="flex items-center gap-1.5">
									<Badge label={src.extractionState} tone="neutral" />
									<Badge label={src.reviewState} tone={src.reviewState === 'verified' ? 'success' : 'warning'} />
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		</div>
	{:else if activeTab === 'proposals'}
		<div class="space-y-4">
			{#if data.proposals.length === 0}
				<EmptyState
					title="No model proposals submitted"
					description="Teacher and classification proposals requiring Admin review will appear here."
				/>
			{:else}
				{#each data.proposals as prop (prop.id)}
					<div class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class="flex items-center gap-2">
								<Badge label={prop.scope} tone={prop.scope === 'global' ? 'danger' : 'info'} />
								<Badge label={prop.changeType.replace(/_/g, ' ')} tone="info" />
								<Badge
									label={prop.status.replace(/_/g, ' ')}
									tone={prop.status === 'approved'
										? 'success'
										: prop.status === 'rejected' || prop.status === 'stale_conflict'
											? 'danger'
											: 'warning'}
								/>
							</div>
							<span class="font-mono text-xs text-gray-500">
								Base Version: {prop.baseModelVersionId.slice(0, 8)}…
							</span>
						</div>

						<p class="mt-3 text-sm text-gray-800">{prop.mathematicalRationale}</p>
						<pre class="mt-2 max-h-40 overflow-y-auto rounded-lg bg-gray-50 p-3 font-mono text-[11px] text-gray-700">{JSON.stringify(prop.proposedChangesJson, null, 2)}</pre>

						{#if prop.status === 'pending' && data.canApproveGlobalModel}
							<form method="POST" action="?/reviewProposal" {@attach enhance()} class="mt-4 space-y-3 border-t border-gray-100 pt-3">
								<input type="hidden" name="proposalId" value={prop.id} />
								<input
									name="reviewerComment"
									required
									minlength="3"
									placeholder="Mandatory Admin review comment & mathematical verification note…"
									class="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs"
								/>
								<div class="flex flex-wrap items-center gap-2">
									<button type="submit" name="decision" value="approved" class="inline-flex items-center gap-1 rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700">
										<CheckCircle2 class="h-3.5 w-3.5" />
										Approve &amp; Publish New Version
									</button>
									<button type="submit" name="decision" value="revision_requested" class="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100">
										<AlertTriangle class="h-3.5 w-3.5" />
										Request Revision
									</button>
									<button type="submit" name="decision" value="no_change_needed" class="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
										No Change Needed
									</button>
									<button type="submit" name="decision" value="rejected" class="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100">
										<XCircle class="h-3.5 w-3.5" />
										Reject
									</button>
								</div>
							</form>
						{:else if prop.reviewerComment}
							<div class="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
								<strong>Reviewer comment:</strong> {prop.reviewerComment}
							</div>
						{/if}
					</div>
				{/each}
			{/if}
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<div class="mb-3 flex items-center gap-2">
					<History class="h-4 w-4 text-indigo-600" />
					<h2 class="text-sm font-semibold text-gray-900">Published Model Version History</h2>
				</div>
				{#if data.versions.length === 0}
					<p class="text-xs text-gray-500">No model versions recorded yet.</p>
				{:else}
					<div class="space-y-2">
						{#each data.versions as ver (ver.id)}
							<div class="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
								<div class="flex items-center justify-between">
									<span class="font-mono font-semibold text-indigo-700">v{ver.versionNumber}</span>
									<Badge label={ver.status} tone={ver.status === 'published' ? 'success' : 'neutral'} />
								</div>
								<p class="mt-1 text-gray-700">{ver.changeSummary || 'Initial model version'}</p>
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="mb-3 text-sm font-semibold text-gray-900">
					Affected Questions &amp; Recheck Queue ({data.rechecks.length})
				</h2>
				{#if data.rechecks.length === 0}
					<p class="text-xs text-gray-500">No pending rechecks triggered by model updates.</p>
				{:else}
					<div class="space-y-2">
						{#each data.rechecks as rc (rc.id)}
							<div class="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-xs">
								<div>
									<div class="font-mono font-medium text-gray-900">Question: {rc.questionId.slice(0, 8)}…</div>
									<div class="text-gray-500">Reason: {rc.recheckReason.replace(/_/g, ' ')}</div>
								</div>
								<Badge label={rc.status} tone={rc.status === 'completed' ? 'success' : 'warning'} />
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs lg:col-span-2">
				<h2 class="mb-3 text-sm font-semibold text-gray-900">
					Question Classification Reports ({data.recentReports.length})
				</h2>
				{#if data.recentReports.length === 0}
					<p class="text-xs text-gray-500">No classification reports recorded yet.</p>
				{:else}
					<div class="space-y-3">
						{#each data.recentReports as rep (rep.id)}
							<div class="rounded-lg border border-gray-100 bg-gray-50 p-3 text-xs">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div class="flex flex-wrap items-center gap-1.5">
										<Badge label={rep.coverageStatus.replace(/_/g, ' ')} tone={rep.coverageStatus === 'represented' ? 'success' : 'warning'} />
										<Badge label={rep.origin.replace(/_/g, ' ')} tone="info" />
										{#if rep.isOutdated}
											<Badge label="Outdated" tone="danger" />
										{/if}
									</div>
									<span class="font-mono text-[11px] text-gray-500">
										{rep.aiProvider ? `${rep.aiProvider}/${rep.aiModelId ?? ''}` : 'Manual'} &bull; Q:{rep.questionId.slice(0, 8)}…
									</span>
								</div>
								{#if rep.questionPrompt}
									<p class="mt-1.5 font-medium text-gray-900">{rep.questionPrompt}</p>
								{/if}
								<p class="mt-1 text-gray-700">{rep.coverageExplanation}</p>
								<div class="mt-1.5 flex flex-wrap gap-1.5">
									{#each rep.appliedNodesJson as nodeRef (nodeRef.nodeRevisionId)}
										<span class="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] text-indigo-700">
											{nodeRef.stableNodeId} ({nodeRef.kind})
										</span>
									{/each}
								</div>
								{#if rep.workedCheckMarkdown}
									<div class="mt-1.5 font-mono text-[11px] text-emerald-700">Check: {rep.workedCheckMarkdown}</div>
								{/if}
								{#if rep.outdatedReason}
									<div class="mt-1 text-[11px] text-red-700">Outdated: {rep.outdatedReason}</div>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>
		</div>
	{/if}
</div>
