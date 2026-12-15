import Link from "next/link";
import styles from "@/components/Navigation.module.css";
import { Li, Ul } from "@/styles/elements";

export const Navigation = () => (
	<nav className={styles.nav}>
		<Ul>
			<Li>
				<Link href="/" className={styles.link}>
					Game
				</Link>
			</Li>
			<Li>
				<Link href="/rules" className={styles.link}>
					Rules
				</Link>
			</Li>
			<Li>
				<Link href="/stats" className={styles.link}>
					Stats
				</Link>
			</Li>
		</Ul>
	</nav>
);
