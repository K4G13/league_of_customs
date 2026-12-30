export type SortDirection = 'asc' | 'desc';

export interface SortState<Field extends string> {
	field: Field | null;
	direction: SortDirection;
}

const collator = new Intl.Collator('pl-PL', {
	numeric: true,
	sensitivity: 'base',
});

export function nextSort<Field extends string>(
	current: SortState<Field>,
	selectedField: Field,
	defaultDirection: SortDirection = 'desc',
): SortState<Field> {
	if (current.field === selectedField) {
		return {
			field: selectedField,
			direction: current.direction === 'asc' ? 'desc' : 'asc',
		};
	}

	return {
		field: selectedField,
		direction: defaultDirection,
	};
}

export function sortRows<T, Field extends string>(
	rows: readonly T[],
	sort: SortState<Field>,
	valueForRow: (row: T, field: Field) => string | number | null | undefined,
): T[] {
	if (!sort.field) return [...rows];

	const field = sort.field;
	const multiplier = sort.direction === 'desc' ? -1 : 1;

	return [...rows].sort((left, right) => {
		const leftValue = valueForRow(left, field);
		const rightValue = valueForRow(right, field);

		if (leftValue == null) return rightValue == null ? 0 : 1;
		if (rightValue == null) return -1;

		const comparison =
			typeof leftValue === 'number' && typeof rightValue === 'number'
				? leftValue - rightValue
				: collator.compare(String(leftValue), String(rightValue));

		return comparison * multiplier;
	});
}
