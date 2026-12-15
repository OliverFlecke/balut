import { useCallback } from "react";
import type { Category } from "@/Category";
import type { Value, WriteValue } from "@/components/Game/state/GameState";
import { Td } from "@/styles/table";
import styles from "./Cell.module.css";

interface CellProps {
	category: Category;
	value: Value;
	suggestion?: Value;
	index: number;
	writeValue?: WriteValue;
}

export const Cell = ({
	category,
	value,
	index,
	suggestion,
	writeValue,
}: CellProps) => {
	const onClick = useCallback(() => {
		if (suggestion && writeValue) {
			writeValue(category, index, suggestion);
		}
	}, [writeValue, index, suggestion, category]);

	return (
		<TdCell onClick={onClick} variant={suggestion ? "suggestion" : "default"}>
			{valueToString(value !== null ? value : suggestion)}
		</TdCell>
	);
};

function valueToString(value?: Value): string {
	if (value === undefined || value === null || value === 0) {
		return "";
	} else if (value === "X") {
		return "X";
	} else {
		return value.toString();
	}
}
type TdCellProps = {
	variant: "suggestion" | "default";
} & React.DetailedHTMLProps<
	React.TdHTMLAttributes<HTMLTableDataCellElement>,
	HTMLTableDataCellElement
>;

const TdCell = (props: TdCellProps) => (
	<Td
		{...props}
		className={`${styles.cell} ${
			props.variant === "suggestion" ? styles.suggestion : ""
		}`}
	/>
);
