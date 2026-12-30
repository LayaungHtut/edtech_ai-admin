export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
	id: string;
	type: ToastType;
	title: string;
	description?: string;
}

class ToastStore {
	items = $state<ToastItem[]>([]);

	push(type: ToastType, title: string, description?: string, durationMs = 4500) {
		const id = crypto.randomUUID();
		this.items = [...this.items, { id, type, title, description }];
		if (durationMs > 0) {
			setTimeout(() => this.dismiss(id), durationMs);
		}
	}

	dismiss(id: string) {
		this.items = this.items.filter((item) => item.id !== id);
	}
}

export const toasts = new ToastStore();
