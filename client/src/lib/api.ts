export class ApiError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

export async function requestJson<T>(url: string, body?: unknown): Promise<T> {
	const response = await fetch(
		url,
		body !== undefined
			? {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body),
				}
			: undefined,
	);

	const rawText = await response.text();
	let data: unknown = null;

	if (rawText) {
		try {
			data = JSON.parse(rawText);
		} catch {
			if (!response.ok) {
				throw new ApiError(`Błąd serwera (HTTP ${response.status}).`, response.status);
			}
			throw new ApiError('Serwer zwrócił nieprawidłową odpowiedź JSON.', response.status);
		}
	}

	if (!response.ok) {
		const message =
			typeof data === 'object' &&
			data !== null &&
			'error' in data &&
			typeof (data as { error: unknown }).error === 'string'
				? (data as { error: string }).error
				: `Błąd HTTP ${response.status}.`;
		throw new ApiError(message, response.status);
	}

	return data as T;
}
