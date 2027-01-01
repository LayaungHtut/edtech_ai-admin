<script lang="ts">
	import { enhance } from '$app/forms';
	import { Building2, Plus, Pencil } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let modalOpen = $state(false);
	let editingInst = $state<(typeof data.institutions)[number] | null>(null);
</script>

<svelte:head>
	<title>Institutions — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex items-center justify-between">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">Institutions</h1>
			<p class="mt-1 text-sm text-gray-500">Schools, districts, academies, and universities on the platform.</p>
		</div>
		<button
			type="button"
			onclick={() => (modalOpen = true)}
			class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
		>
			<Plus class="h-4 w-4" />
			Add Institution
		</button>
	</div>

	{#if form?.error}
		<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.message}
		<div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{form.message}</div>
	{/if}

	{#if data.institutions.length === 0}
		<EmptyState title="No institutions registered" description="Create your first school or organization to assign classrooms and users." />
	{:else}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
			{#each data.institutions as inst (inst.id)}
				<div class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
					<div class="flex items-start justify-between gap-2">
						<div class="flex items-center gap-2.5">
							<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
								<Building2 class="h-4 w-4" />
							</div>
							<div>
								<h2 class="text-sm font-semibold text-gray-900">{inst.name}</h2>
								<p class="font-mono text-xs text-gray-500">{inst.slug}</p>
							</div>
						</div>
						<Badge label={inst.status} tone={inst.status === 'active' ? 'success' : 'danger'} />
					</div>
					<div class="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-gray-50 p-3 text-xs">
						<div>
							<div class="text-gray-500">Members</div>
							<div class="font-mono text-base font-semibold text-gray-900">{inst.memberCount}</div>
						</div>
						<div>
							<div class="text-gray-500">Classrooms</div>
							<div class="font-mono text-base font-semibold text-gray-900">{inst.classroomCount}</div>
						</div>
					</div>
					<div class="mt-4 flex items-center justify-between text-xs text-gray-500">
						<span class="capitalize">{inst.type} &bull; {inst.country}</span>
						<div class="flex items-center gap-3">
							<button
								type="button"
								onclick={() => (editingInst = inst)}
								class="inline-flex items-center gap-1 font-medium text-gray-700 hover:text-indigo-600"
							>
								<Pencil class="h-3 w-3" />
								Edit
							</button>
							<form method="POST" action="?/toggleStatus" {@attach enhance()}>
								<input type="hidden" name="id" value={inst.id} />
								<input type="hidden" name="status" value={inst.status === 'active' ? 'suspended' : 'active'} />
								<button type="submit" class="font-medium text-indigo-600 hover:underline">
									{inst.status === 'active' ? 'Suspend' : 'Activate'}
								</button>
							</form>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<Modal open={modalOpen} title="Add Institution" onClose={() => (modalOpen = false)}>
	<form
		method="POST"
		action="?/create"
		{@attach enhance(() => {
			return async ({ update }) => {
				await update();
				modalOpen = false;
			};
		})}
		class="space-y-4"
	>
		<div>
			<label for="name" class="mb-1 block text-xs font-medium text-gray-700">Name</label>
			<input id="name" name="name" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="slug" class="mb-1 block text-xs font-medium text-gray-700">Slug</label>
				<input id="slug" name="slug" required placeholder="horizon-academy" class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm" />
			</div>
			<div>
				<label for="type" class="mb-1 block text-xs font-medium text-gray-700">Type</label>
				<select id="type" name="type" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					<option value="school">School</option>
					<option value="district">District</option>
					<option value="university">University</option>
					<option value="academy">Academy</option>
					<option value="other">Other</option>
				</select>
			</div>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="country" class="mb-1 block text-xs font-medium text-gray-700">Country</label>
				<input id="country" name="country" value="US" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
			<div>
				<label for="contactEmail" class="mb-1 block text-xs font-medium text-gray-700">Contact Email</label>
				<input id="contactEmail" name="contactEmail" type="email" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
		</div>
		<div class="flex justify-end gap-2">
			<button type="button" onclick={() => (modalOpen = false)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm">Cancel</button>
			<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Create</button>
		</div>
	</form>
</Modal>

<Modal open={Boolean(editingInst)} title="Edit School / Institution" onClose={() => (editingInst = null)}>
	{#if editingInst}
		<form
			method="POST"
			action="?/update"
			{@attach enhance(() => {
				return async ({ update }) => {
					await update();
					editingInst = null;
				};
			})}
			class="space-y-4"
		>
			<input type="hidden" name="id" value={editingInst.id} />
			<div>
				<label for="edit-name" class="mb-1 block text-xs font-medium text-gray-700">School Name</label>
				<input id="edit-name" name="name" required value={editingInst.name} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div>
					<label for="edit-slug" class="mb-1 block text-xs font-medium text-gray-700">Slug</label>
					<input id="edit-slug" name="slug" required value={editingInst.slug} class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm" />
				</div>
				<div>
					<label for="edit-type" class="mb-1 block text-xs font-medium text-gray-700">Type</label>
					<select id="edit-type" name="type" value={editingInst.type} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
						<option value="school">School</option>
						<option value="district">District</option>
						<option value="university">University</option>
						<option value="academy">Academy</option>
						<option value="other">Other</option>
					</select>
				</div>
			</div>
			<div class="grid grid-cols-3 gap-3">
				<div>
					<label for="edit-country" class="mb-1 block text-xs font-medium text-gray-700">Country</label>
					<input id="edit-country" name="country" value={editingInst.country ?? 'US'} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
				</div>
				<div>
					<label for="edit-timezone" class="mb-1 block text-xs font-medium text-gray-700">Timezone</label>
					<input id="edit-timezone" name="timezone" value={editingInst.timezone ?? 'UTC'} class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs" />
				</div>
				<div>
					<label for="edit-status" class="mb-1 block text-xs font-medium text-gray-700">Status</label>
					<select id="edit-status" name="status" value={editingInst.status} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
						<option value="active">Active</option>
						<option value="inactive">Inactive</option>
						<option value="suspended">Suspended</option>
					</select>
				</div>
			</div>
			<div>
				<label for="edit-contactEmail" class="mb-1 block text-xs font-medium text-gray-700">Contact Email</label>
				<input id="edit-contactEmail" name="contactEmail" type="email" value={editingInst.contactEmail ?? ''} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
			<div class="flex justify-end gap-2">
				<button type="button" onclick={() => (editingInst = null)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm">Cancel</button>
				<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Save Changes</button>
			</div>
		</form>
	{/if}
</Modal>
