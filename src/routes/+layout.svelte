<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import ToastContainer from '#lib/components/ToastContainer.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>EdTech AI — Admin Console</title>
</svelte:head>

{@render children()}
<ToastContainer />
