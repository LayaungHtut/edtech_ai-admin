<script lang="ts">
	import { enhance } from '$app/forms';
	import { ShieldCheck, Lock, Mail, AlertCircle, Eye, EyeOff } from 'lucide-svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);
	let showPassword = $state(false);
</script>

<svelte:head>
	<title>Sign In — EdTech AI Admin</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-[#F8F9FB] px-4 py-12">
	<div class="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
		<div class="mb-6 flex flex-col items-center text-center">
			<div class="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
				<ShieldCheck class="h-6 w-6" />
			</div>
			<h1 class="text-xl font-semibold text-gray-900">EdTech AI Admin Console</h1>
			<p class="mt-1 text-sm text-gray-500">
				Curriculum Intelligence &amp; Platform Governance
			</p>
		</div>

		{#if form?.error}
			<div
				role="alert"
				class="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
			>
				<AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{form.error}</span>
			</div>
		{/if}

		<form
			method="POST"
			{@attach enhance(() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			})}
			class="space-y-4"
		>
			<input type="hidden" name="next" value={data.next} />

			<div>
				<label for="email" class="mb-1.5 block text-sm font-medium text-gray-700">
					Administrator Email
				</label>
				<div class="relative">
					<Mail class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
					<input
						id="email"
						name="email"
						type="email"
						required
						autocomplete="email"
						value={form?.email ?? ''}
						placeholder="admin@edtech.local"
						class="w-full rounded-lg border border-gray-300 py-2 pr-3 pl-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
				</div>
			</div>

			<div>
				<div class="mb-1.5 flex items-center justify-between">
					<label for="password" class="block text-sm font-medium text-gray-700">Password</label>
					<a href="/reset-password" class="text-xs font-medium text-indigo-600 hover:text-indigo-700">
						Forgot password?
					</a>
				</div>
				<div class="relative">
					<Lock class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-gray-400" />
					<input
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						required
						autocomplete="current-password"
						placeholder="••••••••••••"
						class="w-full rounded-lg border border-gray-300 py-2 pr-10 pl-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						aria-pressed={showPassword}
						class="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-gray-400 transition hover:text-gray-600"
					>
						{#if showPassword}
							<EyeOff class="h-4 w-4" />
						{:else}
							<Eye class="h-4 w-4" />
						{/if}
					</button>
				</div>
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
			>
				{submitting ? 'Signing in…' : 'Sign in to Admin Console'}
			</button>
		</form>

		<div class="mt-6 border-t border-gray-100 pt-4 text-center text-xs text-gray-500">
			Protected by database-backed sessions, RBAC, and immutable audit logging.
		</div>
	</div>
</div>
