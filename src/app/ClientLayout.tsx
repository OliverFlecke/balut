"use client";

import type { PropsWithChildren } from "react";
import { AuthButton } from "../components/AuthButton";
import { Navigation } from "../components/Navigation";
import styles from "./ClientLayout.module.css";
import { Providers } from "./Providers";

export default function ClientLayout({ children }: PropsWithChildren) {
	return (
		<Providers>
			<main className={styles.main}>
				<header className={styles.header}>
					<h1 className={styles.title}>Balut</h1>
					<div className={styles.nav}>
						<Navigation />
						<AuthButton />
					</div>
				</header>

				<section>{children}</section>
			</main>
		</Providers>
	);
}
