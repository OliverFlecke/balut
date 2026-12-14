import styles from "./table.module.css";

export const Table = (
	props: React.DetailedHTMLProps<
		React.TableHTMLAttributes<HTMLTableElement>,
		HTMLTableElement
	>,
) => <table {...props} className={styles.table}></table>;

export const Tr = (
	props: React.DetailedHTMLProps<
		React.HTMLAttributes<HTMLTableRowElement>,
		HTMLTableRowElement
	>,
) => <tr {...props} />;

export const Th = (
	props: React.DetailedHTMLProps<
		React.ThHTMLAttributes<HTMLTableHeaderCellElement>,
		HTMLTableHeaderCellElement
	>,
) => <th {...props} className={`${styles.th} ${props.className ?? ""}`} />;

export const Td = (
	props: React.DetailedHTMLProps<
		React.TdHTMLAttributes<HTMLTableDataCellElement>,
		HTMLTableDataCellElement
	>,
) => (
	<td
		{...props}
		style={{ minWidth: "2.5rem" }}
		className={`${styles.td} ${props.className ?? ""}`}
	/>
);
