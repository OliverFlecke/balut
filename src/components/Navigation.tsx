import { Settings } from "lucide-react";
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
			<Li>
				<Link
					href="/settings"
					className={styles.icon}
					aria-label="Settings"
					title="Settings"
				>
					<Settings size={28} />
				</Link>
			</Li>
		</Ul>
	</nav>
);
