"use client";

import type { PropsWithChildren } from "react";
import styles from "@/app/ClientLayout.module.css";
import { Providers } from "@/app/Providers";
import { AuthButton } from "@/components/AuthButton";
import { Navigation } from "@/components/Navigation";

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
