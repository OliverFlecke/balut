import { useSyncExternalStore } from "react";

// User preferences, kept in localStorage. Both default to on.
export interface Settings {
	motion: boolean;
	sound: boolean;
}

const KEY = "balut:settings";
const DEFAULTS: Settings = { motion: true, sound: true };
const listeners = new Set<() => void>();
// Cached so useSyncExternalStore gets a stable snapshot.
let current: Settings | undefined;

const read = (): Settings => {
	try {
		return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
	} catch {
		return DEFAULTS;
	}
};

const getSnapshot = (): Settings => {
	current ??= read();
	return current;
};

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export const setSetting = (key: keyof Settings, value: boolean) => {
	current = { ...getSnapshot(), [key]: value };
	localStorage.setItem(KEY, JSON.stringify(current));
	for (const l of listeners) l();
};

// Server and hydration render the defaults; the stored values apply after mount.
export const useSettings = () =>
	useSyncExternalStore(subscribe, getSnapshot, () => DEFAULTS);

// Motion is allowed when the user setting is on and the OS does not ask for reduced motion.
export const motionAllowed = () =>
	typeof window === "undefined" ||
	!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
