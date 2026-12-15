"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import {
	type Settings as SettingsValues,
	setSetting,
	useSettings,
} from "../shared/settings";
import { H3 } from "../styles/elements";
import styles from "./Settings.module.css";

const OPTIONS: [keyof SettingsValues, string][] = [
	["motion", "Dice motion"],
	["sound", "Dice sound"],
];

export const Settings = () => {
	const settings = useSettings();
	return (
		<div className={`${styles.wrapper} wrap-center`}>
			<div className={styles.column}>
				<Link href="/" className={styles.back}>
					<ArrowLeft size={20} /> Back
				</Link>
				<H3>Settings</H3>
				{OPTIONS.map(([key, label]) => (
					<label key={key} className={styles.option}>
						<input
							type="checkbox"
							checked={settings[key]}
							onChange={(e) => setSetting(key, e.target.checked)}
						/>
						{label}
					</label>
				))}
			</div>
		</div>
	);
};
