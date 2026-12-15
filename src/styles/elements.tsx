import type { PropsWithChildren } from "react";
import styles from "@/styles/elements.module.css";

type DefaultProps = PropsWithChildren<{ className?: string }>;

type ButtonVariant = "primary" | "disabled";

export const Button = (
	props: React.DetailedHTMLProps<
		React.ButtonHTMLAttributes<HTMLButtonElement>,
		HTMLButtonElement
	> & { variant?: ButtonVariant },
) => (
	<button
		{...props}
		className={`${styles.button} ${props.variant === "disabled" ? styles.disabled : ""} ${props.className ?? ""}`}
	/>
);

export const Ul = (props: DefaultProps) => (
	<ul className={`${styles.list} ${props.className ?? ""}`}>
		{props.children}
	</ul>
);
export const Li = (props: DefaultProps) => (
	<li className={`${styles.item} ${props.className ?? ""}`}>
		{props.children}
	</li>
);

export const H3 = (
	props: React.DetailedHTMLProps<
		React.HTMLAttributes<HTMLHeadingElement>,
		HTMLHeadingElement
	>,
) => (
	<h3 {...props} className={`${styles.heading3} ${props.className ?? ""}`} />
);

export const H4 = (
	props: React.DetailedHTMLProps<
		React.HTMLAttributes<HTMLHeadingElement>,
		HTMLHeadingElement
	>,
) => (
	<h4 {...props} className={`${styles.heading4} ${props.className ?? ""}`} />
);

export const Form = (
	props: React.DetailedHTMLProps<
		React.FormHTMLAttributes<HTMLFormElement>,
		HTMLFormElement
	>,
) => <form {...props} className={styles.form} />;

export const Input = (
	props: React.DetailedHTMLProps<
		React.InputHTMLAttributes<HTMLInputElement>,
		HTMLInputElement
	>,
) => (
	<input {...props} className={`${styles.input} ${props.className ?? ""}`} />
);
