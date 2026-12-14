"use client";

import { useEffect, useState } from "react";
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

// Shows nothing until we know the session state, then a login link or an avatar.
export const AuthButton = () => {
	const [user, setUser] = useState<User | null | undefined>(undefined);

	useEffect(() => {
		fetch("/api/me")
			.then((r) => (r.ok ? (r.json() as Promise<User | null>) : null))
			.then(setUser)
			.catch(() => setUser(null));
	}, []);

	if (user === undefined) return null;

	if (!user) {
		return (
			<a href="/auth/login" className={styles.link}>
				Log in
			</a>
		);
	}

	return (
		<div className={styles.signedIn}>
			{user.picture ? (
				// biome-ignore lint/performance/noImgElement: remote avatar from the IdP, not an optimizable local asset
				<img
					src={user.picture}
					alt={user.name}
					referrerPolicy="no-referrer"
					className={styles.avatar}
				/>
			) : (
				<span title={user.name} className={styles.initials}>
					{initials(user.name)}
				</span>
			)}
			<form action="/auth/logout" method="post">
				<button type="submit" className={`${styles.link} ${styles.logout}`}>
					Log out
				</button>
			</form>
		</div>
	);
};
