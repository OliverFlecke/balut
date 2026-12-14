import Link from "next/link";
import { Li, Ul } from "../styles/elements";
import styles from "./Navigation.module.css";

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
		</Ul>
	</nav>
);
