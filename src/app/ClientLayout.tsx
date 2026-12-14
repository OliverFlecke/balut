"use client";

import { Navigation } from "../components/Navigation";
import styles from "./ClientLayout.module.css";

export default function ClientLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<main className={styles.main}>
			<header className={styles.header}>
				<h1 className={styles.title}>Balut</h1>
				<Navigation />
			</header>

			<section>{children}</section>
		</main>
	);
}
