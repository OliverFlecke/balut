import { useCallback, useEffect, useRef, useState } from "react";
import type {
	ClientMessage,
	ErrorCode,
	Room,
	ServerMessage,
} from "../worker/room";

// Empty in production (same origin). Set to e.g. http://localhost:8787 for `wrangler dev`.
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
const SESSION_KEY = "balut.session";

export interface Session {
	code: string;
	name: string;
	playerId?: string;
}

export type ClientError = ErrorCode | "unreachable";

export function loadSession(code: string): Session | null {
	try {
		const s = JSON.parse(
			localStorage.getItem(SESSION_KEY) ?? "null",
		) as Session | null;
		return s?.code === code ? s : null;
	} catch {
		return null;
	}
}

export function saveSession(session: Session) {
	localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function createGame(): Promise<string> {
	const res = await fetch(`${API_BASE}/api/games`, { method: "POST" });
	if (!res.ok) throw new Error(`create failed: ${res.status}`);
	return ((await res.json()) as { code: string }).code;
}

function wsUrl(code: string): string {
	if (API_BASE) {
		return `${API_BASE.replace(/^http/, "ws")}/api/games/${code}/ws`;
	}
	const { protocol, host } = window.location;
	return `${protocol === "https:" ? "wss" : "ws"}://${host}/api/games/${code}/ws`;
}

// Joins the game over a WebSocket and keeps the latest server state.
export function useRoom(code: string, name: string, initialPlayerId?: string) {
	const [room, setRoom] = useState<Room | null>(null);
	const [error, setError] = useState<ClientError | null>(null);
	const [playerId, setPlayerId] = useState(initialPlayerId);
	const [connected, setConnected] = useState(false);
	const wsRef = useRef<WebSocket | null>(null);

	useEffect(() => {
		let knownId = initialPlayerId;
		let opened = false;
		let stopped = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		const connect = () => {
			const ws = new WebSocket(wsUrl(code));
			wsRef.current = ws;

			ws.onopen = () => {
				opened = true;
				setConnected(true);
				const join: ClientMessage = { type: "join", name, playerId: knownId };
				ws.send(JSON.stringify(join));
			};

			ws.onmessage = (e) => {
				const msg = JSON.parse(e.data) as ServerMessage;
				switch (msg.type) {
					case "joined":
						knownId = msg.playerId;
						setPlayerId(msg.playerId);
						saveSession({ code, name, playerId: msg.playerId });
						break;
					case "state":
						setRoom(msg.room);
						setError(null);
						break;
					case "error":
						setError(msg.error);
						break;
				}
			};

			ws.onclose = (e) => {
				setConnected(false);
				if (stopped) return;
				if (!opened) {
					// Never connected: bad code or server down. Retrying won't help.
					setError("unreachable");
					return;
				}
				// 4000 = the server refused the join. Don't retry.
				if (e.code === 4000) return;
				timer = setTimeout(connect, 1000);
			};
		};

		connect();
		return () => {
			stopped = true;
			clearTimeout(timer);
			wsRef.current?.close();
		};
	}, [code, name, initialPlayerId]);

	const send = useCallback((msg: ClientMessage) => {
		const ws = wsRef.current;
		if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
	}, []);

	return { room, error, playerId, connected, send };
}
