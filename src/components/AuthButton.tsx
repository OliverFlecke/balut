"use client";

import { LogIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./AuthButton.module.css";

interface User {
	sub: string;
	name: string;
	picture?: string;
}

function initials(name: string): string {
	return (
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0].toUpperCase())
			.join("") || "?"
	);
}

// Shows nothing until we know the session state, then a login link or an avatar that opens a menu.
export const AuthButton = () => {
	const [user, setUser] = useState<User | null | undefined>(undefined);
	const [open, setOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		fetch("/api/me")
			.then((r) => (r.ok ? (r.json() as Promise<User | null>) : null))
			.then(setUser)
			.catch(() => setUser(null));
	}, []);

	// Close on Escape or a click outside the menu.
	useEffect(() => {
		if (!open) return;
		const onPointer = (e: PointerEvent) => {
			if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("pointerdown", onPointer);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", onPointer);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);

	if (user === undefined) return null;

	if (!user) {
		return (
			<a
				href="/auth/login"
				className={styles.link}
				aria-label="Log in"
				title="Log in"
			>
				<LogIn size={28} />
			</a>
		);
	}

	return (
		<div ref={menuRef} className={styles.menu}>
			<button
				type="button"
				className={styles.avatarButton}
				aria-label={`Account menu for ${user.name}`}
				aria-expanded={open}
				onClick={() => setOpen((o) => !o)}
			>
				{user.picture ? (
					// biome-ignore lint/performance/noImgElement: remote avatar from the IdP, not an optimizable local asset
					<img
						src={user.picture}
						alt=""
						referrerPolicy="no-referrer"
						className={styles.avatar}
					/>
				) : (
					<span className={styles.initials}>{initials(user.name)}</span>
				)}
			</button>
			{open && (
				<div className={styles.dropdown}>
					<form action="/auth/logout" method="post">
						<button type="submit" className={styles.menuItem}>
							Log out
						</button>
					</form>
				</div>
			)}
		</div>
	);
};
