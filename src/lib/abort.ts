export function createAbortError(message = 'The operation was aborted'): DOMException {
	return new DOMException(message, 'AbortError');
}

export interface TimeoutSignal {
	signal: AbortSignal;
	cleanup: () => void;
	timedOut: () => boolean;
}

/** Link an optional caller signal to a local timeout signal. */
export function withTimeoutSignal(
	callerSignal: AbortSignal | undefined,
	timeoutMs: number
): TimeoutSignal {
	const controller = new AbortController();
	let timedOut = false;

	const timer = setTimeout(() => {
		timedOut = true;
		controller.abort(new DOMException('The request timed out', 'TimeoutError'));
	}, timeoutMs);

	const onCallerAbort = () => {
		controller.abort(callerSignal?.reason ?? createAbortError());
	};

	if (callerSignal) {
		if (callerSignal.aborted) {
			onCallerAbort();
		} else {
			callerSignal.addEventListener('abort', onCallerAbort, { once: true });
		}
	}

	return {
		signal: controller.signal,
		cleanup: () => {
			clearTimeout(timer);
			callerSignal?.removeEventListener('abort', onCallerAbort);
		},
		timedOut: () => timedOut
	};
}
