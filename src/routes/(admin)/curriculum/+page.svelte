<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Plus, GitBranch, BookOpen, Trash2 } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import ConceptGraph from '#lib/components/ConceptGraph.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let activeTab = $state<'hierarchy' | 'graph' | 'create'>('graph');
	let selectedConceptId = $state<string | null>(null);

	const activeCurriculum = $derived(
		data.curricula.find((c) => c.id === data.activeCurriculumId) ?? null
	);
	const conceptMap = $derived(new Map(data.concepts.map((c) => [c.id, c])));
	const selectedConcept = $derived(selectedConceptId ? conceptMap.get(selectedConceptId) ?? null : null);
	const selectedObjectives = $derived(
		selectedConceptId ? data.objectives.filter((o) => o.conceptId === selectedConceptId) : []
	);
</script>

<svelte:head>
	<title>Curriculum &amp; Concept Graph — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">Curriculum &amp; Concept Graph</h1>
			<p class="mt-1 text-sm text-gray-500">
				Curriculum &rarr; Subject &rarr; Academic Level &rarr; Chapter &rarr; Topic &rarr; Concept with DAG cycle validation.
			</p>
		</div>
		<div class="flex items-center gap-2">
			<select
				aria-label="Select curriculum"
				value={data.activeCurriculumId}
				onchange={(e) => void goto(`/curriculum?curriculumId=${e.currentTarget.value}`)}
				class="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
			>
				{#each data.curricula as curr (curr.id)}
					<option value={curr.id}>{curr.code} — {curr.name}</option>
				{:else}
					<option value="">No curricula yet</option>
				{/each}
			</select>
		</div>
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

	<!-- Active Curriculum Lifecycle Bar -->
	{#if activeCurriculum}
		<div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
			<div class="flex items-center gap-3">
				<BookOpen class="h-5 w-5 text-indigo-600" />
				<div>
					<div class="flex items-center gap-2">
						<span class="font-semibold text-gray-900">{activeCurriculum.name}</span>
						<span class="font-mono text-xs text-gray-500">v{activeCurriculum.version}</span>
						<Badge
							label={activeCurriculum.status}
							tone={activeCurriculum.status === 'published'
								? 'success'
								: activeCurriculum.status === 'archived'
									? 'neutral'
									: 'warning'}
						/>
					</div>
					<p class="text-xs text-gray-500">{activeCurriculum.description ?? 'Canonical curriculum framework'}</p>
				</div>
			</div>
			<div class="flex items-center gap-2">
				{#each ['draft', 'published', 'unpublished', 'archived'] as st (st)}
					{#if activeCurriculum.status !== st}
						<form method="POST" action="?/updateCurriculumStatus" {@attach enhance()}>
							<input type="hidden" name="id" value={activeCurriculum.id} />
							<input type="hidden" name="status" value={st} />
							<button
								type="submit"
								class="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium capitalize text-gray-700 hover:bg-gray-50"
							>
								Mark {st}
							</button>
						</form>
					{/if}
				{/each}
			</div>
		</div>
	{/if}

	<!-- Tabs -->
	<div class="flex gap-2 border-b border-gray-200">
		<button
			type="button"
			onclick={() => (activeTab = 'graph')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'graph'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Concept Graph (Cytoscape.js)
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'hierarchy')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'hierarchy'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Hierarchy ({data.concepts.length} Concepts)
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'create')}
			class="border-b-2 px-4 py-2 text-sm font-medium {activeTab === 'create'
				? 'border-indigo-600 text-indigo-600'
				: 'border-transparent text-gray-500 hover:text-gray-800'}"
		>
			Author Structure &amp; Links
		</button>
	</div>

	{#if activeTab === 'graph'}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			<div class="lg:col-span-2">
				{#if data.concepts.length === 0}
					<EmptyState
						title="No concepts in this curriculum yet"
						description="Switch to Author Structure & Links to add subjects, levels, chapters, topics, and concepts."
					/>
				{:else}
					<ConceptGraph
						nodes={data.graphElements.nodes}
						edges={data.graphElements.edges}
						height="500px"
						onSelectNode={(id) => (selectedConceptId = id)}
					/>
				{/if}
			</div>
			<div class="space-y-4">
				<section class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
					<h2 class="text-sm font-semibold text-gray-900">Selected Concept</h2>
					{#if selectedConcept}
						<div class="mt-3 space-y-3 text-xs">
							<div class="flex items-center justify-between">
								<span class="font-mono font-semibold text-indigo-600">{selectedConcept.code}</span>
								<Badge
									label={selectedConcept.status}
									tone={selectedConcept.status === 'published' ? 'success' : 'warning'}
								/>
							</div>

							<form method="POST" action="?/updateConcept" {@attach enhance()} class="space-y-2">
								<input type="hidden" name="id" value={selectedConcept.id} />
								<input name="name" required value={selectedConcept.name} class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium" />
								<textarea name="description" rows="2" class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">{selectedConcept.description ?? ''}</textarea>
								<div class="grid grid-cols-2 gap-2">
									<select name="difficulty" value={selectedConcept.difficulty} class="rounded-lg border border-gray-300 px-2 py-1 text-xs">
										<option value="foundational">Foundational</option>
										<option value="intermediate">Intermediate</option>
										<option value="advanced">Advanced</option>
										<option value="mastery">Mastery</option>
									</select>
									<input name="estimatedMinutes" type="number" min="5" max="300" value={selectedConcept.estimatedMinutes} class="rounded-lg border border-gray-300 px-2 py-1 font-mono text-xs" />
								</div>
								<button type="submit" class="w-full rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100">
									Save Concept Changes
								</button>
							</form>

							<div class="flex flex-wrap gap-1.5 border-t border-gray-100 pt-2">
								{#each ['published', 'draft', 'archived'] as st (st)}
									{#if selectedConcept.status !== st}
										<form method="POST" action="?/updateConceptStatus" {@attach enhance()}>
											<input type="hidden" name="id" value={selectedConcept.id} />
											<input type="hidden" name="status" value={st} />
											<button type="submit" class="rounded border border-gray-200 px-2 py-1 text-[11px] capitalize text-gray-700 hover:bg-gray-50">
												Mark {st}
											</button>
										</form>
									{/if}
								{/each}
							</div>

							<div class="border-t border-gray-100 pt-2">
								<div class="mb-1.5 font-semibold text-gray-800">Learning Objectives ({selectedObjectives.length})</div>
								<div class="space-y-1">
									{#each selectedObjectives as obj (obj.id)}
										<div class="flex items-start justify-between gap-2 rounded bg-gray-50 px-2 py-1.5">
											<div>
												<span class="font-mono text-[10px] font-semibold uppercase text-indigo-600">{obj.bloomLevel}</span>
												<p class="text-[11px] text-gray-700">{obj.statement}</p>
											</div>
											<form method="POST" action="?/deleteObjective" {@attach enhance()}>
												<input type="hidden" name="id" value={obj.id} />
												<button type="submit" aria-label="Delete objective" class="text-red-500 hover:text-red-700">
													<Trash2 class="h-3 w-3" />
												</button>
											</form>
										</div>
									{/each}
								</div>
								<form method="POST" action="?/addObjective" {@attach enhance()} class="mt-2 space-y-1.5">
									<input type="hidden" name="conceptId" value={selectedConcept.id} />
									<input name="statement" required placeholder="Students will be able to…" class="w-full rounded border border-gray-300 px-2 py-1 text-xs" />
									<div class="flex gap-1.5">
										<select name="bloomLevel" class="flex-1 rounded border border-gray-300 px-2 py-1 text-xs">
											<option value="remember">Remember</option>
											<option value="understand" selected>Understand</option>
											<option value="apply">Apply</option>
											<option value="analyze">Analyze</option>
											<option value="evaluate">Evaluate</option>
											<option value="create">Create</option>
										</select>
										<button type="submit" class="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700">
											Add LO
										</button>
									</div>
								</form>
							</div>
						</div>
					{:else}
						<p class="mt-2 text-xs text-gray-500">Click any node in the concept graph to inspect and edit details.</p>
					{/if}
				</section>

				<section class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
					<div class="mb-3 flex items-center gap-2">
						<GitBranch class="h-4 w-4 text-indigo-600" />
						<h2 class="text-sm font-semibold text-gray-900">Add Concept Relationship</h2>
					</div>
					<form method="POST" action="?/addRelationship" {@attach enhance()} class="space-y-3">
						<div>
							<label for="sourceConceptId" class="mb-1 block text-xs font-medium text-gray-700">Source Concept</label>
							<select id="sourceConceptId" name="sourceConceptId" required class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
								{#each data.concepts as c (c.id)}
									<option value={c.id}>{c.code} — {c.name}</option>
								{/each}
							</select>
						</div>
						<div>
							<label for="relationshipType" class="mb-1 block text-xs font-medium text-gray-700">Relationship Type</label>
							<select id="relationshipType" name="relationshipType" required class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
								<option value="PREREQUISITE">PREREQUISITE (DAG Enforced)</option>
								<option value="PARENT_CHILD">PARENT_CHILD (DAG Enforced)</option>
								<option value="BUILDS_UPON">BUILDS_UPON (DAG Enforced)</option>
								<option value="RELATED_CONCEPT">RELATED_CONCEPT</option>
								<option value="COMMON_CONFUSION">COMMON_CONFUSION</option>
							</select>
						</div>
						<div>
							<label for="targetConceptId" class="mb-1 block text-xs font-medium text-gray-700">Target Concept</label>
							<select id="targetConceptId" name="targetConceptId" required class="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs">
								{#each data.concepts as c (c.id)}
									<option value={c.id}>{c.code} — {c.name}</option>
								{/each}
							</select>
						</div>
						<button type="submit" class="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700">
							Validate &amp; Link Concepts
						</button>
					</form>
				</section>
			</div>
		</div>
	{:else if activeTab === 'hierarchy'}
		<div class="space-y-4">
			<div class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xs">
				<table class="min-w-full divide-y divide-gray-200 text-left text-sm">
					<thead class="bg-gray-50 text-xs font-medium text-gray-500 uppercase">
						<tr>
							<th class="px-4 py-3">Code</th>
							<th class="px-4 py-3">Concept Name</th>
							<th class="px-4 py-3">Difficulty</th>
							<th class="px-4 py-3">Est. Time</th>
							<th class="px-4 py-3">Status</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-gray-100">
						{#each data.concepts as c (c.id)}
							<tr>
								<td class="px-4 py-3 font-mono text-xs font-semibold text-indigo-600">{c.code}</td>
								<td class="px-4 py-3">
									<div class="font-medium text-gray-900">{c.name}</div>
									<div class="text-xs text-gray-500">{c.description ?? ''}</div>
								</td>
								<td class="px-4 py-3 capitalize">{c.difficulty}</td>
								<td class="px-4 py-3 font-mono text-xs">{c.estimatedMinutes} min</td>
								<td class="px-4 py-3"><Badge label={c.status} tone={c.status === 'published' ? 'success' : 'warning'} /></td>
							</tr>
						{:else}
							<tr><td colspan="5" class="px-4 py-6 text-center text-xs text-gray-500">No concepts authored yet.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if data.relationships.length > 0}
				<div class="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs">
					<h2 class="mb-3 text-sm font-semibold text-gray-900">Active Concept Edges ({data.relationships.length})</h2>
					<div class="space-y-2">
						{#each data.relationships as rel (rel.id)}
							<div class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
								<div>
									<span class="font-mono font-semibold">{conceptMap.get(rel.sourceConceptId)?.code ?? rel.sourceConceptId}</span>
									<span class="mx-2 rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">{rel.relationshipType}</span>
									<span class="font-mono font-semibold">{conceptMap.get(rel.targetConceptId)?.code ?? rel.targetConceptId}</span>
								</div>
								<form method="POST" action="?/deleteRelationship" {@attach enhance()}>
									<input type="hidden" name="id" value={rel.id} />
									<button type="submit" aria-label="Delete relationship" class="text-red-600 hover:text-red-700">
										<Trash2 class="h-3.5 w-3.5" />
									</button>
								</form>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
			<!-- New Curriculum -->
			<form method="POST" action="?/createCurriculum" {@attach enhance()} class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Plus class="h-4 w-4 text-indigo-600" /> 1. New Curriculum</h2>
				<input name="code" required placeholder="Code (e.g. MATH-2026)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-sm" />
				<input name="name" required placeholder="Curriculum Name" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				<textarea name="description" rows="2" placeholder="Description" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"></textarea>
				<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">Create Curriculum</button>
			</form>

			<!-- New Subject -->
			<form method="POST" action="?/createSubject" {@attach enhance()} class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Plus class="h-4 w-4 text-indigo-600" /> 2. New Subject</h2>
				<select name="curriculumId" required class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
					{#each data.curricula as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
				</select>
				<input name="code" required placeholder="Subject Code (e.g. PHYS)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-sm" />
				<input name="name" required placeholder="Subject Name" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">Create Subject</button>
			</form>

			<!-- New Academic Level -->
			<form method="POST" action="?/createLevel" {@attach enhance()} class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Plus class="h-4 w-4 text-indigo-600" /> 3. Academic Level</h2>
				<select name="curriculumId" required class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
					{#each data.curricula as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
				</select>
				<input name="code" required placeholder="Code (e.g. G10)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-sm" />
				<input name="name" required placeholder="Name (e.g. Grade 10)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">Create Level</button>
			</form>

			<!-- New Chapter -->
			<form method="POST" action="?/createChapter" {@attach enhance()} class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Plus class="h-4 w-4 text-indigo-600" /> 4. New Chapter</h2>
				<select name="subjectId" required class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
					{#each data.subjects as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
				<select name="academicLevelId" required class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
					{#each data.levels as l (l.id)}<option value={l.id}>{l.name}</option>{/each}
				</select>
				<input name="code" required placeholder="Code (e.g. CH-2)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-sm" />
				<input name="title" required placeholder="Chapter Title" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">Create Chapter</button>
			</form>

			<!-- New Topic -->
			<form method="POST" action="?/createTopic" {@attach enhance()} class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Plus class="h-4 w-4 text-indigo-600" /> 5. New Topic</h2>
				<select name="chapterId" required class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
					{#each data.chapters as ch (ch.id)}<option value={ch.id}>{ch.code} — {ch.title}</option>{/each}
				</select>
				<input name="code" required placeholder="Code (e.g. TOP-2.1)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-sm" />
				<input name="title" required placeholder="Topic Title" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">Create Topic</button>
			</form>

			<!-- New Concept -->
			<form method="POST" action="?/createConcept" {@attach enhance()} class="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
				<h2 class="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Plus class="h-4 w-4 text-indigo-600" /> 6. New Concept</h2>
				<select name="topicId" required class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
					{#each data.topics as t (t.id)}<option value={t.id}>{t.code} — {t.title}</option>{/each}
				</select>
				<input name="code" required placeholder="Code (e.g. ALG-201)" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-sm" />
				<input name="name" required placeholder="Concept Name" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				<div class="grid grid-cols-2 gap-2">
					<select name="difficulty" class="rounded-lg border border-gray-300 px-2 py-1.5 text-xs">
						<option value="foundational">Foundational</option>
						<option value="intermediate" selected>Intermediate</option>
						<option value="advanced">Advanced</option>
						<option value="mastery">Mastery</option>
					</select>
					<input name="estimatedMinutes" type="number" value="30" min="5" max="300" class="rounded-lg border border-gray-300 px-2 py-1.5 font-mono text-xs" />
				</div>
				<textarea name="description" rows="2" placeholder="Concept description" class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"></textarea>
				<button type="submit" class="w-full rounded-lg bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-700">Create Concept</button>
			</form>
		</div>
	{/if}
</div>
