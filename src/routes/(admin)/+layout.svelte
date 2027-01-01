<script lang="ts">
	import { page } from '$app/state';
	import {
		LayoutDashboard,
		Users,
		Building2,
		BookOpen,
		FileUp,
		Layers,
		Cpu,
		Sliders,
		BarChart3,
		ShieldAlert,
		LogOut,
		Menu,
		X,
		GraduationCap,
		GitBranch
	} from 'lucide-svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let mobileOpen = $state(false);

	const isSuperAdmin = $derived(data.user.roles.some((r) => r.slug === 'super_admin'));
	function can(perm: string): boolean {
		return isSuperAdmin || data.user.permissions.includes(perm);
	}

	const navItems = $derived(
		[
			{ href: '/', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.read' },
			{ href: '/users', label: 'Users & Roles', icon: Users, perm: 'users.read' },
			{ href: '/institutions', label: 'Institutions', icon: Building2, perm: 'institutions.read' },
			{ href: '/curriculum', label: 'Curriculum & Graph', icon: BookOpen, perm: 'curriculum.read' },
			{ href: '/reasoning', label: 'Reasoning & Stages', icon: GitBranch, perm: 'reasoning_model.read' },
			{ href: '/content', label: '5-Mode Content', icon: Layers, perm: 'content.read' },
			{ href: '/imports', label: 'Curriculum Import', icon: FileUp, perm: 'curriculum.import' },
			{ href: '/ai-providers', label: 'AI Providers', icon: Cpu, perm: 'ai.read' },
			{ href: '/settings', label: 'Platform Settings', icon: Sliders, perm: 'settings.read' },
			{ href: '/analytics', label: 'Analytics', icon: BarChart3, perm: 'analytics.read' },
			{ href: '/audit-logs', label: 'Audit Logs', icon: ShieldAlert, perm: 'audit.read' }
		].filter((item) => can(item.perm))
	);

	function isActive(href: string): boolean {
		if (href === '/') return page.url.pathname === '/';
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}
</script>

<div class="flex min-h-screen bg-[#F8F9FB] text-gray-900">
	<!-- Mobile backdrop -->
	{#if mobileOpen}
		<button
			type="button"
			aria-label="Close navigation menu"
			class="fixed inset-0 z-30 bg-gray-900/40 lg:hidden"
			onclick={() => (mobileOpen = false)}
		></button>
	{/if}

	<!-- Sidebar -->
	<aside
		class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 {mobileOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
	>
		<div class="flex h-16 items-center justify-between border-b border-gray-200 px-5">
			<a href="/" class="flex items-center gap-2.5">
				<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
					<GraduationCap class="h-5 w-5" />
				</div>
				<div>
					<div class="text-sm font-semibold text-gray-900">EdTech AI</div>
					<div class="text-[11px] font-medium tracking-wide text-indigo-600 uppercase">
						Admin Console
					</div>
				</div>
			</a>
			<button
				type="button"
				class="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden"
				onclick={() => (mobileOpen = false)}
				aria-label="Close sidebar"
			>
				<X class="h-5 w-5" />
			</button>
		</div>

		<nav aria-label="Primary admin navigation" class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
			{#each navItems as item (item.href)}
				<a
					href={item.href}
					onclick={() => (mobileOpen = false)}
					class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition {isActive(
						item.href
					)
						? 'bg-indigo-50 text-indigo-700'
						: 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}"
					aria-current={isActive(item.href) ? 'page' : undefined}
				>
					<item.icon
						class="h-4 w-4 shrink-0 {isActive(item.href) ? 'text-indigo-600' : 'text-gray-400'}"
					/>
					<span class="flex-1">{item.label}</span>
					{#if item.href === '/users' && data.pendingApprovalsCount > 0}
						<span class="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
							{data.pendingApprovalsCount}
						</span>
					{/if}
				</a>
			{/each}
		</nav>

		<div class="border-t border-gray-200 p-4">
			<div class="mb-3 flex items-center gap-3">
				<div class="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
					{(data.user.firstName[0] ?? data.user.email[0] ?? 'A').toUpperCase()}
				</div>
				<div class="min-w-0 flex-1">
					<div class="truncate text-sm font-medium text-gray-900">{data.user.displayName}</div>
					<div class="truncate text-xs text-gray-500">{data.user.roles[0]?.name ?? 'Admin'}</div>
				</div>
			</div>
			<form method="POST" action="/logout">
				<button
					type="submit"
					class="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
				>
					<LogOut class="h-3.5 w-3.5" />
					Sign Out
				</button>
			</form>
		</div>
	</aside>

	<!-- Main column -->
	<div class="flex min-w-0 flex-1 flex-col">
		<header class="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur-xs lg:px-8">
			<div class="flex items-center gap-3">
				<button
					type="button"
					class="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
					onclick={() => (mobileOpen = true)}
					aria-label="Open navigation menu"
				>
					<Menu class="h-5 w-5" />
				</button>
				<span class="text-xs font-medium text-gray-500">
					Canonical Platform Governance &bull; Shared Neon PostgreSQL
				</span>
			</div>
			<div class="flex items-center gap-3">
				<span class="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 sm:inline-flex">
					RBAC Enforced
				</span>
				<span class="font-mono text-xs text-gray-500">{data.user.email}</span>
			</div>
		</header>

		<main class="flex-1 p-4 lg:p-8">
			{@render children()}
		</main>
	</div>
</div>
