// Empty in production (same origin). Set to e.g. http://localhost:3000 for `cf dev`.
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
	constructor(public status: number) {
		super(`HTTP ${status}`);
	}
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
	const label = `API ${init?.method ?? "GET"} ${path}`;
	let res: Response;
	try {
		res = await fetch(`${API_BASE}${path}`, init);
	} catch (error) {
		console.error(`${label} failed (network)`, error);
		throw error;
	}
	if (!res.ok) {
		// 401 is expected for signed-out visitors, so it isn't logged.
		if (res.status !== 401)
			console.error(
				`${label} -> ${res.status}`,
				await res.text().catch(() => ""),
			);
		throw new ApiError(res.status);
	}
	return (await res.json()) as T;
}

// Client errors (401, 404, ...) won't change on retry. Retry network and 5xx errors twice.
export function shouldRetry(failureCount: number, error: unknown): boolean {
	if (error instanceof ApiError && error.status < 500) return false;
	return failureCount < 2;
}
