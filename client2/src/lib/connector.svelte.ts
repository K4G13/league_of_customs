import type { ConnectorConnectionState, ConnectorStatusResponse } from '#lib/types.js';

const CONNECTOR_URL = 'http://127.0.0.1:5123';
const POLL_INTERVAL_MS = 5000;
const REQUEST_TIMEOUT_MS = 2500;

export const connectorState = $state<{
	status: ConnectorConnectionState;
	checking: boolean;
	version: string | null;
	summoner: string | null;
	phase: string | null;
	inGame: boolean;
	message: string;
	lastChecked: number | null;
}>({
	status: 'disconnected',
	checking: false,
	version: null,
	summoner: null,
	phase: null,
	inGame: false,
	message: 'Sprawdzanie połączenia z connectorem…',
	lastChecked: null,
});

let inFlight = false;

export async function checkConnector(): Promise<void> {
	if (inFlight) return;
	inFlight = true;
	connectorState.checking = true;

	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	try {
		const response = await fetch(`${CONNECTOR_URL}/status`, {
			signal: controller.signal,
		});

		if (!response.ok) {
			connectorState.status = 'no_lol';
			connectorState.summoner = null;
			connectorState.phase = null;
			connectorState.inGame = false;
			connectorState.version = null;
			connectorState.message =
				response.status === 404
					? 'Connector działa, ale to starsza wersja — uruchom connector2.exe.'
					: `Connector odpowiedział błędem HTTP ${response.status}.`;
			return;
		}

		const data = (await response.json()) as Partial<ConnectorStatusResponse>;
		connectorState.version = data.version ?? null;

		if (data.lcuConnected) {
			connectorState.status = 'connected';
			connectorState.summoner = data.summoner ?? null;
			connectorState.phase = data.phase ?? null;
			connectorState.inGame = Boolean(data.inGame);
			connectorState.message = data.inGame
				? `Połączono (w trakcie gry)${data.summoner ? ` · ${data.summoner}` : ''}`
				: `Połączono z connectorem i klientem LoL${data.summoner ? ` · ${data.summoner}` : ''}`;
		} else {
			connectorState.status = 'no_lol';
			connectorState.summoner = null;
			connectorState.phase = null;
			connectorState.inGame = false;
			connectorState.message = data.error
				? `Connector działa — ${data.error}`
				: 'Connector działa, ale klient LoL nie odpowiada.';
		}
	} catch {
		connectorState.status = 'disconnected';
		connectorState.summoner = null;
		connectorState.phase = null;
		connectorState.inGame = false;
		connectorState.version = null;
		connectorState.message = 'Brak połączenia z connectorem (127.0.0.1:5123).';
	} finally {
		clearTimeout(timeoutId);
		connectorState.lastChecked = Date.now();
		connectorState.checking = false;
		inFlight = false;
	}
}

export async function requestConnectorJson<T>(path: string): Promise<T> {
	let response: Response;
	try {
		response = await fetch(`${CONNECTOR_URL}${path}`);
	} catch {
		throw new Error('Uruchom connector2.exe i spróbuj ponownie.');
	}

	const rawText = await response.text();
	let data: unknown = null;
	if (rawText) {
		try {
			data = JSON.parse(rawText);
		} catch {
			throw new Error(`Connector zwrócił nieprawidłową odpowiedź (HTTP ${response.status}).`);
		}
	}

	if (!response.ok) {
		const message =
			typeof data === 'object' &&
			data !== null &&
			'error' in data &&
			typeof (data as { error: unknown }).error === 'string'
				? (data as { error: string }).error
				: `Connector zwrócił błąd HTTP ${response.status}.`;
		throw new Error(message);
	}

	return data as T;
}

export function startConnectorPolling(): () => void {
	let timer: ReturnType<typeof setInterval> | null = null;

	const startTimer = () => {
		if (timer) return;
		timer = setInterval(() => {
			void checkConnector();
		}, POLL_INTERVAL_MS);
	};

	const stopTimer = () => {
		if (!timer) return;
		clearInterval(timer);
		timer = null;
	};

	const handleVisibilityChange = () => {
		if (document.hidden) {
			stopTimer();
		} else {
			void checkConnector();
			startTimer();
		}
	};

	void checkConnector();
	if (!document.hidden) startTimer();
	document.addEventListener('visibilitychange', handleVisibilityChange);

	return () => {
		stopTimer();
		document.removeEventListener('visibilitychange', handleVisibilityChange);
	};
}
