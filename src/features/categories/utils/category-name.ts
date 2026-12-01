/**
 * Clean Admin input using the same explicit ASCII whitespace set as the
 * database uniqueness expression: space, tab, LF, CR, form feed, and VT.
 * Unicode whitespace is intentionally preserved so the app does not silently
 * apply a broader rule than PostgreSQL.
 */
export function cleanCategoryName(name: string): string {
  return name.replace(/^[ \t\n\r\f\v]+|[ \t\n\r\f\v]+$/g, "").replace(/[ \t\n\r\f\v]+/g, " ");
}

/** PostgreSQL is the final authority for duplicates; this identifies its named index error. */
export function isCategoryNameUniqueViolation(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  return error?.code === "23505" && error.message?.includes("categories_normalized_name_key") === true;
}
