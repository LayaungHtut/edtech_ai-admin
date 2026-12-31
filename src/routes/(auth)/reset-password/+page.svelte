<script lang="ts">
	import { enhance } from '$app/forms';
	import { KeyRound, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Reset Password — EdTech AI Admin</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-[#F8F9FB] px-4 py-12">
	<div class="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
		<div class="mb-6 flex flex-col items-center text-center">
			<div class="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
				<KeyRound class="h-5 w-5" />
			</div>
			<h1 class="text-xl font-semibold text-gray-900">Password Recovery</h1>
			<p class="mt-1 text-sm text-gray-500">
				{data.token ? 'Choose a new strong password (12+ characters).' : 'Request a time-limited reset token.'}
			</p>
		</div>

		{#if form?.error}
			<div role="alert" class="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
				<AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{form.error}</span>
			</div>
		{/if}

		{#if form?.message}
			<div role="status" class="mb-4 flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
				<CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{form.message}</span>
			</div>
		{/if}

		{#if data.token}
			<form method="POST" action="?/completeReset" {@attach enhance()} class="space-y-4">
				<input type="hidden" name="token" value={data.token} />
				<div>
					<label for="newPassword" class="mb-1.5 block text-sm font-medium text-gray-700">
						New Password
					</label>
					<input
						id="newPassword"
						name="newPassword"
						type="password"
						required
						minlength="12"
						class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
					<p class="mt-1 text-xs text-gray-500">
						Minimum 12 characters including uppercase, lowercase, number, and symbol.
					</p>
				</div>
				<button
					type="submit"
					class="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
				>
					Update Password
				</button>
			</form>
		{:else}
			<form method="POST" action="?/requestReset" {@attach enhance()} class="space-y-4">
				<div>
					<label for="email" class="mb-1.5 block text-sm font-medium text-gray-700">
						Administrator Email
					</label>
					<input
						id="email"
						name="email"
						type="email"
						required
						class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</div>
				<button
					type="submit"
					class="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
				>
					Send Reset Instructions
				</button>
			</form>
		{/if}

		<div class="mt-6 text-center">
			<a href="/login" class="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700">
				<ArrowLeft class="h-4 w-4" />
				Back to Sign In
			</a>
		</div>
	</div>
</div>
