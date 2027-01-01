<script lang="ts">
	import { enhance } from '$app/forms';
	import { School, Plus, Pencil, UserPlus, Trash2 } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let createModalOpen = $state(false);
	let editingClass = $state<(typeof data.classrooms)[number] | null>(null);

	const instMap = $derived(new Map(data.institutions.map((i) => [i.id, i.name])));
	const levelMap = $derived(new Map(data.levels.map((l) => [l.id, l.name])));
	const subjectMap = $derived(new Map(data.subjects.map((s) => [s.id, s.name])));

	const membersByClass = $derived.by(() => {
		const map = new Map<string, typeof data.memberships>();
		for (const m of data.memberships) {
			const list = map.get(m.classroomId) ?? [];
			list.push(m);
			map.set(m.classroomId, list);
		}
		return map;
	});
</script>

<svelte:head>
	<title>Classrooms &amp; Assignments — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">Classrooms &amp; Assignments</h1>
			<p class="mt-1 text-sm text-gray-500">
				Create classes by School, Grade, and Subject, then assign Teachers and enroll Students. Assigned Teachers upload lecture materials in the Teacher app.
			</p>
		</div>
		{#if data.canWriteClassrooms}
			<button
				type="button"
				onclick={() => (createModalOpen = true)}
				class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700"
			>
				<Plus class="h-4 w-4" />
				Create Class
			</button>
		{/if}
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

	{#if data.classrooms.length === 0}
		<EmptyState
			title="No classes created yet"
			description="Create your first class linked to a School, Grade, and Subject, then assign Teachers and Students."
		/>
	{:else}
		<div class="space-y-5">
			{#each data.classrooms as cls (cls.id)}
				<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="flex items-start gap-3">
							<div class="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
								<School class="h-5 w-5" />
							</div>
							<div>
								<div class="flex flex-wrap items-center gap-2">
									<h2 class="text-base font-semibold text-gray-900">{cls.name}</h2>
									<span class="font-mono text-xs text-indigo-600">{cls.code}</span>
									<Badge label={cls.status} tone={cls.status === 'active' ? 'success' : 'neutral'} />
								</div>
								<div class="mt-1 flex flex-wrap gap-3 text-xs text-gray-500">
									<span>School: <strong class="text-gray-700">{instMap.get(cls.institutionId) ?? '—'}</strong></span>
									<span>Grade: <strong class="text-gray-700">{cls.academicLevelId ? (levelMap.get(cls.academicLevelId) ?? '—') : 'Unassigned'}</strong></span>
									<span>Subject: <strong class="text-gray-700">{cls.subjectId ? (subjectMap.get(cls.subjectId) ?? '—') : 'Unassigned'}</strong></span>
									{#if cls.term}<span>Term: <strong class="text-gray-700">{cls.term}</strong></span>{/if}
								</div>
							</div>
						</div>
						{#if data.canWriteClassrooms}
							<button
								type="button"
								onclick={() => (editingClass = cls)}
								class="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
							>
								<Pencil class="h-3.5 w-3.5" />
								Edit Class
							</button>
						{/if}
					</div>

					<!-- Roster & Assignment Controls -->
					<div class="mt-4 grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 lg:grid-cols-2">
						<!-- Teachers -->
						<div class="space-y-2.5 rounded-lg bg-gray-50 p-3.5">
							<h3 class="text-xs font-semibold tracking-wider text-gray-600 uppercase">
								Assigned Teachers ({(membersByClass.get(cls.id) ?? []).filter((m) => m.role !== 'student').length})
							</h3>
							<div class="space-y-1.5">
								{#each (membersByClass.get(cls.id) ?? []).filter((m) => m.role !== 'student') as m (m.id)}
									<div class="flex items-center justify-between rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs">
										<div>
											<span class="font-medium text-gray-900">{m.displayName ?? m.email}</span>
											<span class="ml-1.5 font-mono text-[11px] text-indigo-600">{m.role.replace('_', ' ')}</span>
										</div>
										{#if data.canWriteClassrooms}
											<form method="POST" action="?/removeMember" {@attach enhance()}>
												<input type="hidden" name="membershipId" value={m.id} />
												<input type="hidden" name="classroomId" value={cls.id} />
												<button type="submit" aria-label="Remove teacher" class="text-red-500 hover:text-red-700">
													<Trash2 class="h-3.5 w-3.5" />
												</button>
											</form>
										{/if}
									</div>
								{:else}
									<p class="text-xs text-gray-500">No teachers assigned yet.</p>
								{/each}
							</div>
							{#if data.canWriteClassrooms}
								<form method="POST" action="?/assignMember" {@attach enhance()} class="flex flex-wrap gap-1.5 pt-1">
									<input type="hidden" name="classroomId" value={cls.id} />
									<select name="userId" required class="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs">
										<option value="">Select Teacher…</option>
										{#each data.teachers as t (t.id)}
											<option value={t.id}>{t.displayName ?? t.email} ({t.email})</option>
										{/each}
									</select>
									<select name="role" class="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs">
										<option value="lead_teacher">Lead Teacher</option>
										<option value="co_teacher">Co-Teacher</option>
									</select>
									<button type="submit" class="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700">
										<UserPlus class="h-3 w-3" />
										Assign
									</button>
								</form>
							{/if}
						</div>

						<!-- Students -->
						<div class="space-y-2.5 rounded-lg bg-gray-50 p-3.5">
							<h3 class="text-xs font-semibold tracking-wider text-gray-600 uppercase">
								Enrolled Students ({(membersByClass.get(cls.id) ?? []).filter((m) => m.role === 'student').length})
							</h3>
							<div class="space-y-1.5">
								{#each (membersByClass.get(cls.id) ?? []).filter((m) => m.role === 'student') as m (m.id)}
									<div class="flex items-center justify-between rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs">
										<div>
											<span class="font-medium text-gray-900">{m.displayName ?? m.email}</span>
											<span class="ml-1.5 font-mono text-[11px] text-gray-500">{m.email}</span>
										</div>
										{#if data.canWriteClassrooms}
											<form method="POST" action="?/removeMember" {@attach enhance()}>
												<input type="hidden" name="membershipId" value={m.id} />
												<input type="hidden" name="classroomId" value={cls.id} />
												<button type="submit" aria-label="Remove student" class="text-red-500 hover:text-red-700">
													<Trash2 class="h-3.5 w-3.5" />
												</button>
											</form>
										{/if}
									</div>
								{:else}
									<p class="text-xs text-gray-500">No students enrolled yet.</p>
								{/each}
							</div>
							{#if data.canWriteClassrooms}
								<form method="POST" action="?/assignMember" {@attach enhance()} class="flex flex-wrap gap-1.5 pt-1">
									<input type="hidden" name="classroomId" value={cls.id} />
									<input type="hidden" name="role" value="student" />
									<select name="userId" required class="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs">
										<option value="">Select Student…</option>
										{#each data.students as s (s.id)}
											<option value={s.id}>{s.displayName ?? s.email} ({s.email})</option>
										{/each}
									</select>
									<button type="submit" class="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700">
										<UserPlus class="h-3 w-3" />
										Enroll
									</button>
								</form>
							{/if}
						</div>
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>

<!-- Create Class Modal -->
<Modal open={createModalOpen} title="Create Class" onClose={() => (createModalOpen = false)}>
	<form
		method="POST"
		action="?/createClassroom"
		{@attach enhance(() => {
			return async ({ update }) => {
				await update();
				createModalOpen = false;
			};
		})}
		class="space-y-3"
	>
		<div>
			<label for="cls-inst" class="mb-1 block text-xs font-medium text-gray-700">School / Institution</label>
			<select id="cls-inst" name="institutionId" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
				{#each data.institutions as i (i.id)}<option value={i.id}>{i.name}</option>{/each}
			</select>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="cls-name" class="mb-1 block text-xs font-medium text-gray-700">Class Name</label>
				<input id="cls-name" name="name" required placeholder="Grade 12 Math — Section A" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
			<div>
				<label for="cls-code" class="mb-1 block text-xs font-medium text-gray-700">Class Code</label>
				<input id="cls-code" name="code" required placeholder="G12-MATH-A" class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm uppercase" />
			</div>
		</div>
		<div class="grid grid-cols-3 gap-2">
			<div>
				<label for="cls-curr" class="mb-1 block text-xs font-medium text-gray-700">Curriculum</label>
				<select id="cls-curr" name="curriculumId" class="w-full rounded-lg border border-gray-300 px-2 py-2 text-xs">
					<option value="">Optional</option>
					{#each data.curricula as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
				</select>
			</div>
			<div>
				<label for="cls-lvl" class="mb-1 block text-xs font-medium text-gray-700">Grade / Level</label>
				<select id="cls-lvl" name="academicLevelId" class="w-full rounded-lg border border-gray-300 px-2 py-2 text-xs">
					<option value="">Optional</option>
					{#each data.levels as l (l.id)}<option value={l.id}>{l.name}</option>{/each}
				</select>
			</div>
			<div>
				<label for="cls-sub" class="mb-1 block text-xs font-medium text-gray-700">Subject</label>
				<select id="cls-sub" name="subjectId" class="w-full rounded-lg border border-gray-300 px-2 py-2 text-xs">
					<option value="">Optional</option>
					{#each data.subjects as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			</div>
		</div>
		<div>
			<label for="cls-term" class="mb-1 block text-xs font-medium text-gray-700">Academic Term (Optional)</label>
			<input id="cls-term" name="term" placeholder="2026–2027" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
		</div>
		<div class="flex justify-end gap-2 pt-2">
			<button type="button" onclick={() => (createModalOpen = false)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm">Cancel</button>
			<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Create Class</button>
		</div>
	</form>
</Modal>

<!-- Edit Class Modal -->
<Modal open={Boolean(editingClass)} title="Edit Class" onClose={() => (editingClass = null)}>
	{#if editingClass}
		<form
			method="POST"
			action="?/updateClassroom"
			{@attach enhance(() => {
				return async ({ update }) => {
					await update();
					editingClass = null;
				};
			})}
			class="space-y-3"
		>
			<input type="hidden" name="id" value={editingClass.id} />
			<div>
				<label for="edit-cls-inst" class="mb-1 block text-xs font-medium text-gray-700">School / Institution</label>
				<select id="edit-cls-inst" name="institutionId" required value={editingClass.institutionId} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					{#each data.institutions as i (i.id)}<option value={i.id}>{i.name}</option>{/each}
				</select>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div>
					<label for="edit-cls-name" class="mb-1 block text-xs font-medium text-gray-700">Class Name</label>
					<input id="edit-cls-name" name="name" required value={editingClass.name} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
				</div>
				<div>
					<label for="edit-cls-code" class="mb-1 block text-xs font-medium text-gray-700">Class Code</label>
					<input id="edit-cls-code" name="code" required value={editingClass.code} class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm uppercase" />
				</div>
			</div>
			<div class="grid grid-cols-3 gap-2">
				<select name="curriculumId" value={editingClass.curriculumId ?? ''} class="rounded-lg border border-gray-300 px-2 py-2 text-xs">
					<option value="">Curriculum</option>
					{#each data.curricula as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
				</select>
				<select name="academicLevelId" value={editingClass.academicLevelId ?? ''} class="rounded-lg border border-gray-300 px-2 py-2 text-xs">
					<option value="">Grade / Level</option>
					{#each data.levels as l (l.id)}<option value={l.id}>{l.name}</option>{/each}
				</select>
				<select name="subjectId" value={editingClass.subjectId ?? ''} class="rounded-lg border border-gray-300 px-2 py-2 text-xs">
					<option value="">Subject</option>
					{#each data.subjects as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<input name="term" value={editingClass.term ?? ''} placeholder="Term" class="rounded-lg border border-gray-300 px-3 py-2 text-sm" />
				<select name="status" value={editingClass.status} class="rounded-lg border border-gray-300 px-3 py-2 text-sm">
					<option value="active">Active</option>
					<option value="archived">Archived</option>
				</select>
			</div>
			<div class="flex justify-end gap-2 pt-2">
				<button type="button" onclick={() => (editingClass = null)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm">Cancel</button>
				<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Save Class</button>
			</div>
		</form>
	{/if}
</Modal>
