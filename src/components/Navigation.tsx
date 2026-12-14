import Link from "next/link";
import { Li, Ul } from "../styles/elements";
import styles from "./Navigation.module.css";

export const Navigation = () => (
	<nav>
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
				<Link href="/multiplayer" className={styles.link}>
					Multiplayer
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
