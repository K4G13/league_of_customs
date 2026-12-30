export function sortRows(rows, field, direction, valueForRow = (row) => row[field]) {
  if (!field) return rows;

  const multiplier = direction === "desc" ? -1 : 1;
  const collator = new Intl.Collator("pl", {
    numeric: true,
    sensitivity: "base",
  });

  return [...rows].sort((left, right) => {
    const leftValue = valueForRow(left, field);
    const rightValue = valueForRow(right, field);

    if (leftValue == null) return rightValue == null ? 0 : 1;
    if (rightValue == null) return -1;

    const comparison =
      typeof leftValue === "number" && typeof rightValue === "number"
        ? leftValue - rightValue
        : collator.compare(String(leftValue), String(rightValue));

    return comparison * multiplier;
  });
}

export function nextSort(field, direction, selectedField) {
  if (field === selectedField) {
    return {
      field,
      direction: direction === "asc" ? "desc" : "asc",
    };
  }

  return { field, direction: "asc" };
}
