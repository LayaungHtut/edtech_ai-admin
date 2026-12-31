<script lang="ts">
	import { enhance } from '$app/forms';
	import { ArrowLeft, Shield, KeyRound, History, UserPen } from 'lucide-svelte';
	import Badge from '#lib/components/Badge.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const permKeySet = $derived(new Set(data.rolePermissionKeys));
	const primaryRoleId = $derived(data.assignedRoles[0]?.roleId ?? '');
</script>

<svelte:head>
	<title>{data.target.displayName ?? data.target.email} — User Details</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<a href="/users" class="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700">
			<ArrowLeft class="h-3.5 w-3.5" />
			Back to Users
		</a>
		<div class="mt-2 flex flex-wrap items-center justify-between gap-3">
			<div>
				<h1 class="text-2xl font-semibold text-gray-900">
					{data.target.displayName || data.target.email}
				</h1>
				<p class="font-mono text-xs text-gray-500">{data.target.email}</p>
			</div>
			<div class="flex items-center gap-2">
				<form method="POST" action="?/issueTemporaryPassword" {@attach enhance()}>
					<button
						type="submit"
						class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
					>
						<KeyRound class="h-3.5 w-3.5" />
						Issue Temporary Password
					</button>
				</form>
				<Badge
					label={data.target.status}
					tone={data.target.status === 'active' ? 'success' : 'danger'}
				/>
			</div>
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
	{#if form?.issuedTempPassword}
		<div class="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-950">
			<div class="font-semibold">One-Time Temporary Password (never logged):</div>
			<div class="mt-1 font-mono text-sm font-bold">{form.issuedTempPassword}</div>
			<p class="mt-1 text-indigo-800">
				Share securely with {data.target.email}. They will be prompted to change it on next login.
			</p>
		</div>
	{/if}

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		<!-- Profile Edit -->
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs lg:col-span-2">
			<div class="mb-4 flex items-center gap-2">
				<UserPen class="h-4 w-4 text-indigo-600" />
				<h2 class="text-sm font-semibold text-gray-900">Profile Details</h2>
			</div>
			<form method="POST" action="?/updateProfile" {@attach enhance()} class="grid grid-cols-1 gap-3 sm:grid-cols-4">
				<div>
					<label for="firstName" class="mb-1 block text-xs font-medium text-gray-700">First Name</label>
					<input id="firstName" name="firstName" required value={data.target.firstName ?? ''} class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				</div>
				<div>
					<label for="lastName" class="mb-1 block text-xs font-medium text-gray-700">Last Name</label>
					<input id="lastName" name="lastName" required value={data.target.lastName ?? ''} class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				</div>
				<div>
					<label for="displayName" class="mb-1 block text-xs font-medium text-gray-700">Display Name</label>
					<input id="displayName" name="displayName" value={data.target.displayName ?? ''} class="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
				</div>
				<div>
					<label for="timezone" class="mb-1 block text-xs font-medium text-gray-700">Timezone</label>
					<input id="timezone" name="timezone" value={data.target.timezone ?? 'UTC'} class="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-mono text-xs" />
				</div>
				<div class="sm:col-span-4 flex justify-end">
					<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700">
						Save Profile
					</button>
				</div>
			</form>
		</section>

		<!-- Role Assignments -->
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<div class="mb-4 flex items-center gap-2">
				<Shield class="h-4 w-4 text-indigo-600" />
				<h2 class="text-sm font-semibold text-gray-900">RBAC Role Assignments</h2>
			</div>
			<div class="space-y-2">
				{#each data.assignedRoles as ar (ar.assignmentId)}
					<div class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
						<div>
							<div class="text-sm font-medium text-gray-900">{ar.name}</div>
							<div class="font-mono text-xs text-gray-500">Rank {ar.hierarchyRank}</div>
						</div>
						<form method="POST" action="?/revokeRole" {@attach enhance()}>
							<input type="hidden" name="assignmentId" value={ar.assignmentId} />
							<button type="submit" class="text-xs font-medium text-red-600 hover:text-red-700">
								Revoke
							</button>
						</form>
					</div>
				{/each}
			</div>

			<form method="POST" action="?/assignRole" {@attach enhance()} class="mt-4 flex gap-2">
				<select name="roleSlug" class="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm">
					{#each data.allRoles as r (r.id)}
						<option value={r.slug}>{r.name} (Rank {r.hierarchyRank})</option>
					{/each}
				</select>
				<button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
					Assign
				</button>
			</form>
		</section>

		<!-- Sessions -->
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<div class="mb-4 flex items-center gap-2">
				<KeyRound class="h-4 w-4 text-indigo-600" />
				<h2 class="text-sm font-semibold text-gray-900">Login Sessions</h2>
			</div>
			<div class="space-y-2">
				{#each data.activeSessions as s (s.id)}
					<div class="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-xs">
						<div>
							<div class="font-medium text-gray-900">
								Scope: <span class="uppercase">{s.appScope}</span> &bull; IP: <span class="font-mono">{s.ipAddress ?? '—'}</span>
							</div>
							<div class="font-mono text-gray-500">
								Expires {new Date(s.expiresAt).toLocaleString()}
							</div>
						</div>
						{#if s.revokedAt}
							<Badge label="Revoked" tone="neutral" />
						{:else}
							<form method="POST" action="?/revokeSession" {@attach enhance()}>
								<input type="hidden" name="sessionId" value={s.id} />
								<button type="submit" class="text-xs font-medium text-red-600 hover:underline">
									Revoke
								</button>
							</form>
						{/if}
					</div>
				{:else}
					<p class="text-xs text-gray-500">No session records yet.</p>
				{/each}
			</div>
		</section>
	</div>

	<!-- Role Permission Management (Super Admin) -->
	{#if data.canManageRoles && primaryRoleId}
		<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
			<div class="mb-3 flex items-center justify-between">
				<div>
					<h2 class="text-sm font-semibold text-gray-900">
						Permissions for Primary Role: {data.assignedRoles[0]?.name}
					</h2>
					<p class="text-xs text-gray-500">Toggle fine-grained RBAC capabilities (Super Admin only).</p>
				</div>
			</div>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.allPermissions as perm (perm.id)}
					<form method="POST" action="?/toggleRolePermission" {@attach enhance()} class="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
						<input type="hidden" name="roleId" value={primaryRoleId} />
						<input type="hidden" name="permissionId" value={perm.id} />
						<input type="hidden" name="grant" value={String(!permKeySet.has(`${primaryRoleId}:${perm.id}`))} />
						<span class="font-mono text-gray-800">{perm.code}</span>
						<button
							type="submit"
							class="rounded px-2 py-0.5 font-medium {permKeySet.has(`${primaryRoleId}:${perm.id}`)
								? 'bg-green-100 text-green-800 hover:bg-green-200'
								: 'bg-gray-200 text-gray-600 hover:bg-gray-300'}"
						>
							{permKeySet.has(`${primaryRoleId}:${perm.id}`) ? 'Granted' : 'Grant'}
						</button>
					</form>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Audit Trail -->
	<section class="rounded-xl border border-gray-200 bg-white p-5 shadow-2xs">
		<div class="mb-4 flex items-center gap-2">
			<History class="h-4 w-4 text-indigo-600" />
			<h2 class="text-sm font-semibold text-gray-900">Account Audit History</h2>
		</div>
		{#if data.recentAudits.length === 0}
			<p class="text-xs text-gray-500">No audit entries for this user.</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full divide-y divide-gray-100 text-left text-xs">
					<thead class="text-gray-500 uppercase">
						<tr>
							<th class="py-2 pr-4">Timestamp</th>
							<th class="py-2 pr-4">Action</th>
							<th class="py-2 pr-4">Actor Role</th>
							<th class="py-2">Correlation ID</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-gray-100 font-mono">
						{#each data.recentAudits as log (log.id)}
							<tr>
								<td class="py-2 pr-4 text-gray-600">{new Date(log.createdAt).toLocaleString()}</td>
								<td class="py-2 pr-4 font-semibold text-gray-900">{log.action}</td>
								<td class="py-2 pr-4 text-gray-600">{log.actorRole ?? 'system'}</td>
								<td class="py-2 text-gray-500">{log.correlationId}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>
