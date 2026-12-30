<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Search, UserPlus, ExternalLink, ShieldBan, ShieldCheck } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let searchQuery = $state('');
	let statusFilter = $state('');
	let roleFilter = $state('');
	let createModalOpen = $state(false);
	let confirmTarget = $state<{ id: string; email: string; nextStatus: 'active' | 'suspended' } | null>(null);

	$effect(() => {
		searchQuery = data.filters.q;
		statusFilter = data.filters.status;
		roleFilter = data.filters.role;
	});

	function applyFilters(pageNum = 1) {
		const params = new URLSearchParams();
		if (searchQuery.trim()) params.set('q', searchQuery.trim());
		if (statusFilter) params.set('status', statusFilter);
		if (roleFilter) params.set('role', roleFilter);
		params.set('sort', data.filters.sort);
		params.set('dir', data.filters.dir);
		params.set('page', String(pageNum));
		void goto(`/users?${params.toString()}`);
	}

	function statusTone(status: string): 'success' | 'danger' | 'warning' | 'neutral' {
		if (status === 'active') return 'success';
		if (status === 'suspended') return 'danger';
		if (status === 'pending_verification') return 'warning';
		return 'neutral';
	}
</script>

<svelte:head>
	<title>User Management — EdTech AI Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
		<div>
			<h1 class="text-2xl font-semibold text-gray-900">User Management</h1>
			<p class="mt-1 text-sm text-gray-500">
				Manage accounts, RBAC role assignments, institutional affiliations, and account status.
			</p>
		</div>
		<button
			type="button"
			onclick={() => (createModalOpen = true)}
			class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700"
		>
			<UserPlus class="h-4 w-4" />
			Create User
		</button>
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

	<!-- Filter Bar -->
	<form
		onsubmit={(e) => {
			e.preventDefault();
			applyFilters(1);
		}}
		class="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-2xs md:grid-cols-4"
	>
		<div class="relative md:col-span-2">
			<Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
			<input
				type="search"
				bind:value={searchQuery}
				placeholder="Search by name or email…"
				class="w-full rounded-lg border border-gray-300 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
			/>
		</div>
		<select
			bind:value={statusFilter}
			onchange={() => applyFilters(1)}
			class="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 focus:border-indigo-500 focus:outline-none"
		>
			<option value="">All Statuses</option>
			<option value="active">Active</option>
			<option value="suspended">Suspended</option>
			<option value="pending_verification">Pending Verification</option>
			<option value="deactivated">Deactivated</option>
		</select>
		<select
			bind:value={roleFilter}
			onchange={() => applyFilters(1)}
			class="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 focus:border-indigo-500 focus:outline-none"
		>
			<option value="">All Roles</option>
			{#each data.roles as role (role.id)}
				<option value={role.slug}>{role.name}</option>
			{/each}
		</select>
	</form>

	<!-- Users Table -->
	<div class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xs">
		{#if data.users.length === 0}
			<div class="p-6">
				<EmptyState
					title="No matching users found"
					description="Try broadening your search or clearing role and status filters."
				/>
			</div>
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-gray-200 text-left text-sm">
					<thead class="bg-gray-50 text-xs font-medium tracking-wider text-gray-500 uppercase">
						<tr>
							<th class="px-4 py-3">User</th>
							<th class="px-4 py-3">Role(s)</th>
							<th class="px-4 py-3">Institution</th>
							<th class="px-4 py-3">Status</th>
							<th class="px-4 py-3">Registered</th>
							<th class="px-4 py-3">Last Login</th>
							<th class="px-4 py-3 text-right">Actions</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-gray-100">
						{#each data.users as u (u.id)}
							<tr class="hover:bg-gray-50/70">
								<td class="px-4 py-3">
									<div class="font-medium text-gray-900">{u.name}</div>
									<div class="font-mono text-xs text-gray-500">{u.email}</div>
								</td>
								<td class="px-4 py-3">
									<div class="flex flex-wrap gap-1">
										{#each u.roles as r (r.slug)}
											<Badge label={r.name} tone="info" />
										{/each}
									</div>
								</td>
								<td class="px-4 py-3 text-gray-600">{u.institutionName}</td>
								<td class="px-4 py-3">
									<Badge label={u.status.replace('_', ' ')} tone={statusTone(u.status)} />
								</td>
								<td class="px-4 py-3 font-mono text-xs text-gray-500">
									{new Date(u.createdAt).toLocaleDateString()}
								</td>
								<td class="px-4 py-3 font-mono text-xs text-gray-500">
									{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
								</td>
								<td class="px-4 py-3 text-right">
									<div class="inline-flex items-center gap-2">
										<a
											href="/users/{u.id}"
											class="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
										>
											Details
											<ExternalLink class="h-3 w-3" />
										</a>
										{#if u.status === 'active'}
											<button
												type="button"
												onclick={() =>
													(confirmTarget = { id: u.id, email: u.email, nextStatus: 'suspended' })}
												class="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
											>
												<ShieldBan class="h-3 w-3" />
												Suspend
											</button>
										{:else}
											<button
												type="button"
												onclick={() =>
													(confirmTarget = { id: u.id, email: u.email, nextStatus: 'active' })}
												class="inline-flex items-center gap-1 rounded-md border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700 hover:bg-green-100"
											>
												<ShieldCheck class="h-3 w-3" />
												Reactivate
											</button>
										{/if}
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<!-- Pagination -->
			<div class="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-xs text-gray-600">
				<span class="font-mono">
					Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} users)
				</span>
				<div class="flex gap-2">
					<button
						type="button"
						disabled={data.pagination.page <= 1}
						onclick={() => applyFilters(data.pagination.page - 1)}
						class="rounded-md border border-gray-200 px-3 py-1 font-medium hover:bg-gray-50 disabled:opacity-40"
					>
						Previous
					</button>
					<button
						type="button"
						disabled={data.pagination.page >= data.pagination.totalPages}
						onclick={() => applyFilters(data.pagination.page + 1)}
						class="rounded-md border border-gray-200 px-3 py-1 font-medium hover:bg-gray-50 disabled:opacity-40"
					>
						Next
					</button>
				</div>
			</div>
		{/if}
	</div>
</div>

<!-- Create User Modal -->
<Modal open={createModalOpen} title="Create User Account" onClose={() => (createModalOpen = false)}>
	<form
		method="POST"
		action="?/createUser"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				createModalOpen = false;
			};
		}}
		class="space-y-4"
	>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="firstName" class="mb-1 block text-xs font-medium text-gray-700">First Name</label>
				<input id="firstName" name="firstName" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
			<div>
				<label for="lastName" class="mb-1 block text-xs font-medium text-gray-700">Last Name</label>
				<input id="lastName" name="lastName" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
			</div>
		</div>
		<div>
			<label for="email" class="mb-1 block text-xs font-medium text-gray-700">Email</label>
			<input id="email" name="email" type="email" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
		</div>
		<div>
			<label for="password" class="mb-1 block text-xs font-medium text-gray-700">Temporary Password (12+ chars)</label>
			<input id="password" name="password" type="password" required minlength="12" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="roleSlug" class="mb-1 block text-xs font-medium text-gray-700">Primary Role</label>
				<select id="roleSlug" name="roleSlug" required class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					{#each data.roles as role (role.id)}
						<option value={role.slug}>{role.name}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="institutionId" class="mb-1 block text-xs font-medium text-gray-700">Institution (Optional)</label>
				<select id="institutionId" name="institutionId" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
					<option value="">None / Global</option>
					{#each data.institutions as inst (inst.id)}
						<option value={inst.id}>{inst.name}</option>
					{/each}
				</select>
			</div>
		</div>
		<div class="flex justify-end gap-2 pt-2">
			<button type="button" onclick={() => (createModalOpen = false)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700">
				Cancel
			</button>
			<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
				Create Account
			</button>
		</div>
	</form>
</Modal>

<!-- Sensitive Operation Confirmation Modal -->
<Modal
	open={Boolean(confirmTarget)}
	title={confirmTarget?.nextStatus === 'suspended' ? 'Confirm Account Suspension' : 'Confirm Account Reactivation'}
	onClose={() => (confirmTarget = null)}
>
	{#if confirmTarget}
		<form
			method="POST"
			action="?/toggleStatus"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
					confirmTarget = null;
				};
			}}
			class="space-y-4"
		>
			<input type="hidden" name="userId" value={confirmTarget.id} />
			<input type="hidden" name="status" value={confirmTarget.nextStatus} />
			<p class="text-sm text-gray-600">
				{#if confirmTarget.nextStatus === 'suspended'}
					Suspending <span class="font-mono font-medium text-gray-900">{confirmTarget.email}</span> will immediately revoke all active sessions across the platform and record an audit log entry.
				{:else}
					Reactivate <span class="font-mono font-medium text-gray-900">{confirmTarget.email}</span>?
				{/if}
			</p>
			{#if confirmTarget.nextStatus === 'suspended'}
				<div>
					<label for="reason" class="mb-1 block text-xs font-medium text-gray-700">Reason for Suspension</label>
					<input id="reason" name="reason" required placeholder="Policy violation or security request" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
				</div>
			{/if}
			<div class="flex justify-end gap-2">
				<button type="button" onclick={() => (confirmTarget = null)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700">
					Cancel
				</button>
				<button
					type="submit"
					class="rounded-lg px-4 py-2 text-sm font-medium text-white {confirmTarget.nextStatus === 'suspended'
						? 'bg-red-600 hover:bg-red-700'
						: 'bg-green-600 hover:bg-green-700'}"
				>
					Confirm
				</button>
			</div>
		</form>
	{/if}
</Modal>
