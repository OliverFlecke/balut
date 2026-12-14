"use client";

import { useEffect, useState } from "react";

interface User {
	sub: string;
	name: string;
	picture?: string;
}

const linkClasses = "text-lg mx-2 no-underline text-blue-400";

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
			<a href="/auth/login" className={linkClasses}>
				Log in
			</a>
		);
	}

	return (
		<div className="flex flex-row items-center mx-2">
			{user.picture ? (
				// biome-ignore lint/performance/noImgElement: remote avatar from the IdP, not an optimizable local asset
				<img
					src={user.picture}
					alt={user.name}
					referrerPolicy="no-referrer"
					className="w-9 h-9 rounded-full"
				/>
			) : (
				<span
					title={user.name}
					className="w-9 h-9 rounded-full bg-blue-400 text-white flex items-center justify-center font-bold"
				>
					{initials(user.name)}
				</span>
			)}
			<form action="/auth/logout" method="post">
				<button type="submit" className={`${linkClasses} ml-2`}>
					Log out
				</button>
			</form>
		</div>
	);
};
