import Link from "next/link";
import { Li, Ul } from "../styles/elements";

const linkClasses = "text-lg mx-2 pointer no-underline text-blue-400";

export const Navigation = () => (
	<nav>
		<Ul className="flex flex-row">
			<Li>
				<Link href="/" className={linkClasses}>
					Game
				</Link>
			</Li>
			<Li>
				<Link href="/rules" className={linkClasses}>
					Rules
				</Link>
			</Li>
			<Li>
				<Link href="/multiplayer" className={linkClasses}>
					Multiplayer
				</Link>
			</Li>
		</Ul>
	</nav>
);
