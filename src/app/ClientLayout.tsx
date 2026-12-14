"use client";

import { AuthButton } from "../components/AuthButton";
import { Navigation } from "../components/Navigation";

export default function ClientLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<main className="p-3 font-display w-full min-h-screen h-full bg-gray-200 dark:bg-gray-900 text-gray-900 dark:text-gray-200">
			<header className="flex flex-row justify-between">
				<h1 className="m-0 text-5xl no-underline">Balut</h1>
				<div className="flex flex-row items-center">
					<Navigation />
					<AuthButton />
				</div>
			</header>

			<section>{children}</section>
		</main>
	);
}
