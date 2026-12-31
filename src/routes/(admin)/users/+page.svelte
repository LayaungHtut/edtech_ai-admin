<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import {
		Search,
		UserPlus,
		ExternalLink,
		ShieldBan,
		ShieldCheck,
		CheckCircle2,
		XCircle,
		Copy,
		Clock,
		GraduationCap,
		Users
	} from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let searchQuery = $state('');
	let statusFilter = $state('');
	let roleFilter = $state('');
	let createModalOpen = $state(false);
	let creatingUser = $state(false);
	let defaultCreateRole = $state('teacher');
	let autoGeneratePassword = $state(true);
	let copiedCreds = $state(false);
	let rejectTarget = $state<{ id: string; email: string; name: string } | null>(null);
	let confirmTarget = $state<{ id: string; email: string; nextStatus: 'active' | 'suspended' } | null>(null);

	function openCreateModal(roleSlug: string) {
		defaultCreateRole = roleSlug;
		autoGeneratePassword = true;
		createModalOpen = true;
	}

	async function copyCredentials(email: string, tempPassword: string) {
		try {
			await navigator.clipboard.writeText(`Email: ${email}\nTemporary Password: ${tempPassword}`);
			copiedCreds = true;
			setTimeout(() => (copiedCreds = false), 2500);
		} catch {
			copiedCreds = false;
		}
	}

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
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={() => openCreateModal('teacher')}
				class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
			>
				<Users class="h-4 w-4" />
				Create Teacher
			</button>
			<button
				type="button"
				onclick={() => openCreateModal('student')}
				class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
			>
				<GraduationCap class="h-4 w-4" />
				Create Student
			</button>
			<button
				type="button"
				onclick={() => openCreateModal('support_admin')}
				class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700"
			>
				<UserPlus class="h-4 w-4" />
				Create User
			</button>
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

	<!-- One-Time Temporary Password Banner -->
	{#if form?.createdCredentials}
		<div class="rounded-xl border border-indigo-200 bg-indigo-50 p-4 shadow-2xs">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 class="text-sm font-semibold text-indigo-950">
						One-Time Temporary Credentials ({form.createdCredentials.roleName})
					</h2>
					<p class="mt-0.5 text-xs text-indigo-800">
						Share these credentials securely with the user. This temporary password is shown only once and is never logged.
						{#if form.createdCredentials.mustChangePassword}
							The user will be required to change their password on first sign-in.
						{/if}
					</p>
					<div class="mt-2 flex flex-wrap gap-4 font-mono text-xs text-indigo-950">
						<span>Email: <strong>{form.createdCredentials.email}</strong></span>
						<span>Temp Password: <strong>{form.createdCredentials.temporaryPassword}</strong></span>
					</div>
				</div>
				<button
					type="button"
					onclick={() =>
						form?.createdCredentials &&
						copyCredentials(
							form.createdCredentials.email,
							form.createdCredentials.temporaryPassword
						)}
					class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
				>
					<Copy class="h-3.5 w-3.5" />
					{copiedCreds ? 'Copied!' : 'Copy Credentials'}
				</button>
			</div>
		</div>
	{/if}

	<!-- Pending Teacher & Student Signup Approvals Queue -->
	{#if data.pendingSignups.length > 0}
		<section class="rounded-xl border border-amber-200 bg-amber-50/70 p-5 shadow-2xs">
			<div class="mb-3 flex items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<Clock class="h-4 w-4 text-amber-700" />
					<h2 class="text-sm font-semibold text-amber-950">
						Pending Teacher &amp; Student Signup Approvals ({data.pendingSignups.length})
					</h2>
				</div>
				<span class="text-xs text-amber-800">
					Accounts signed up via Teacher or Student apps remain blocked until approved.
				</span>
			</div>
			<div class="space-y-2">
				{#each data.pendingSignups as pending (pending.id)}
					<div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-4 py-3 text-sm">
						<div>
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-medium text-gray-900">{pending.name}</span>
								<span class="font-mono text-xs text-gray-500">{pending.email}</span>
								{#each pending.roles as r (r.slug)}
									<Badge label={r.name} tone="info" />
								{/each}
							</div>
							<div class="mt-0.5 text-xs text-gray-500">
								Institution: {pending.institutionName} &bull; Requested {new Date(pending.createdAt).toLocaleString()}
							</div>
						</div>
						<div class="flex items-center gap-2">
							<form method="POST" action="?/approveSignup" {@attach enhance()}>
								<input type="hidden" name="userId" value={pending.id} />
								<button
									type="submit"
									class="inline-flex items-center gap-1 rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
								>
									<CheckCircle2 class="h-3.5 w-3.5" />
									Approve
								</button>
							</form>
							<button
								type="button"
								onclick={() => (rejectTarget = { id: pending.id, email: pending.email, name: pending.name })}
								class="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
							>
								<XCircle class="h-3.5 w-3.5" />
								Decline
							</button>
						</div>
					</div>
				{/each}
			</div>
		</section>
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
		{@attach enhance(() => {
			creatingUser = true;
			return async ({ update }) => {
				await update();
				creatingUser = false;
				createModalOpen = false;
			};
		})}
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
		<div class="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
			<label class="flex items-center gap-2 text-xs font-medium text-gray-800">
				<input
					type="checkbox"
					name="autoGeneratePassword"
					bind:checked={autoGeneratePassword}
				/>
				Auto-generate a strong temporary password (recommended)
			</label>
			{#if !autoGeneratePassword}
				<div>
					<label for="password" class="mb-1 block text-xs font-medium text-gray-700">Manual Temporary Password (12+ chars)</label>
					<input id="password" name="password" type="password" required minlength="12" class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" />
				</div>
			{/if}
			<label class="flex items-center gap-2 text-xs text-gray-600">
				<input type="checkbox" name="mustChangePassword" checked />
				Require user to change temporary password on first login
			</label>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="roleSlug" class="mb-1 block text-xs font-medium text-gray-700">Primary Role</label>
				<select id="roleSlug" name="roleSlug" required value={defaultCreateRole} class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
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
			<button type="button" disabled={creatingUser} onclick={() => (createModalOpen = false)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 disabled:opacity-50">
				Cancel
			</button>
			<button type="submit" disabled={creatingUser} class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
				{creatingUser ? 'Creating…' : 'Create Account'}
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
			{@attach enhance(() => {
				return async ({ update }) => {
					await update();
					confirmTarget = null;
				};
			})}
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

<!-- Decline Pending Signup Modal -->
<Modal
	open={Boolean(rejectTarget)}
	title="Decline Signup Request"
	onClose={() => (rejectTarget = null)}
>
	{#if rejectTarget}
		<form
			method="POST"
			action="?/rejectSignup"
			{@attach enhance(() => {
				return async ({ update }) => {
					await update();
					rejectTarget = null;
				};
			})}
			class="space-y-4"
		>
			<input type="hidden" name="userId" value={rejectTarget.id} />
			<p class="text-sm text-gray-600">
				Decline signup for <strong class="text-gray-900">{rejectTarget.name}</strong> (<span class="font-mono">{rejectTarget.email}</span>)? Their account will be deactivated and blocked from signing in.
			</p>
			<div>
				<label for="rejectReason" class="mb-1 block text-xs font-medium text-gray-700">Reason</label>
				<input
					id="rejectReason"
					name="reason"
					required
					placeholder="Unverified institutional affiliation"
					class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
				/>
			</div>
			<div class="flex justify-end gap-2">
				<button type="button" onclick={() => (rejectTarget = null)} class="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700">
					Cancel
				</button>
				<button type="submit" class="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
					Decline Signup
				</button>
			</div>
		</form>
	{/if}
</Modal>
