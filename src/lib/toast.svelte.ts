let message = $state<string | null>(null);
let timer: ReturnType<typeof setTimeout> | null = null;

export const toast = {
	get message(): string | null {
		return message;
	},
	show(text: string, durationMs = 3200): void {
		message = text;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			message = null;
			timer = null;
		}, durationMs);
	},
	clear(): void {
		message = null;
		if (timer) clearTimeout(timer);
		timer = null;
	}
};
