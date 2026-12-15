import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { request, shouldRetry } from "@/api/http";
import type { BalutValues } from "@/shared/game";

export interface User {
	sub: string;
	name: string;
	picture?: string;
}

export interface Summary {
	played: number;
	wins?: number | null;
	total: number | null;
	average: number | null;
	best: number | null;
	worst: number | null;
}

export interface Stats {
	multiplayer: Summary | null;
	single: Summary | null;
}

export interface GameRow {
	game_id: string;
	game_type: "single" | "multiplayer";
	finished_at: string;
	score: number;
	player_count: number | null;
	placement: number | null;
}

export interface GameList {
	page: number;
	size: number;
	total: number;
	games: GameRow[];
}

export interface GameDetail {
	game_id: string;
	game_type: "single" | "multiplayer";
	finished_at: string;
	players: {
		you: boolean;
		score: number;
		placement: number;
		board: BalutValues;
	}[];
}

// Signed-out users get 401 from the stats API. Hooks return no data in that case.
export const useMe = () =>
	useQuery({
		queryKey: ["me"],
		queryFn: () => request<User | null>("/api/me"),
		retry: shouldRetry,
	});

export const useMyStats = (enabled: boolean) =>
	useQuery({
		queryKey: ["stats", "me"],
		queryFn: () => request<Stats>("/api/stats/me"),
		enabled,
		retry: shouldRetry,
	});

export const useGames = (page: number) =>
	useQuery({
		queryKey: ["stats", "games", page],
		queryFn: () => request<GameList>(`/api/stats/games?page=${page}`),
		placeholderData: keepPreviousData,
		retry: shouldRetry,
	});

export const useGame = (id: string) =>
	useQuery({
		queryKey: ["stats", "game", id],
		queryFn: () =>
			request<GameDetail>(`/api/stats/games/${encodeURIComponent(id)}`),
		retry: shouldRetry,
	});

// Refreshes the summary and the game list after a new result is saved.
export const useSubmitSingle = () => {
	const queryClient = useQueryClient();
	const mutation = useMutation({
		mutationFn: (input: { values: BalutValues; gameId: string }) =>
			request<{ ok: boolean }>("/api/stats/single", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(input),
			}),
		onSuccess: () => {
			toast.success("Game saved");
			return queryClient.invalidateQueries({ queryKey: ["stats"] });
		},
		// Retry sends the same gameId, so the server ignores it if the first save got through.
		onError: (_error, input) =>
			toast.error("Couldn't save your game", {
				// Stays until dismissed, so it can be read and reported.
				duration: Number.POSITIVE_INFINITY,
				action: { label: "Retry", onClick: () => mutation.mutate(input) },
			}),
	});
	return mutation;
};

export const useCreateGame = () =>
	useMutation({
		mutationFn: async () =>
			(await request<{ code: string }>("/api/games", { method: "POST" })).code,
	});
