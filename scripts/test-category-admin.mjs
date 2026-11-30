/**
 * Unit tests for the admin Categories list helpers.
 *
 *   node --experimental-strip-types --no-warnings --test scripts/test-category-admin.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  describeCategorySpecs,
  filterCategories,
  summarizeCategories,
} from "../src/features/categories/utils/category-admin.ts";
import {
  cleanCategoryName,
  isCategoryNameUniqueViolation,
} from "../src/features/categories/utils/category-name.ts";

const cat = (name, active, productCount) => ({ id: name, name, slug: name.toLowerCase(), active, productCount });
const list = [cat("Snacks", true, 4), cat("Bags", true, 0), cat("Seasonal", false, 0)];

test("summary counts active, inactive and empty categories", () => {
  assert.deepEqual(summarizeCategories(list), { total: 3, active: 2, inactive: 1, empty: ["Bags", "Seasonal"] });
  assert.deepEqual(summarizeCategories([]), { total: 0, active: 0, inactive: 0, empty: [] });
});

test("filter combines search (name or slug) with the status chip", () => {
  assert.equal(filterCategories(list, "", "all").length, 3);
  assert.deepEqual(filterCategories(list, "  SNA ", "all").map((c) => c.name), ["Snacks"]);
  assert.deepEqual(filterCategories(list, "", "inactive").map((c) => c.name), ["Seasonal"]);
  assert.deepEqual(filterCategories(list, "bags", "inactive"), []);
});

test("spec chips: required beats option, unconfigured is skipped, order is fixed", () => {
  const attr = (attributeKey, isRequired, isVariantEligible) => ({ attributeKey, isRequired, isVariantEligible });
  assert.deepEqual(
    describeCategorySpecs([attr("size", false, true), attr("color", true, false), attr("material", false, false)]),
    ["Color required", "Size option"],
  );
  assert.deepEqual(describeCategorySpecs([]), []);
});

test("category input cleanup matches the database ASCII whitespace contract", () => {
  assert.equal(cleanCategoryName("  Home   &   Kitchen  "), "Home & Kitchen");
  assert.equal(cleanCategoryName("\tHome\nKitchen\r\n"), "Home Kitchen");
  assert.equal(cleanCategoryName("\fHome\vKitchen\f"), "Home Kitchen");
  assert.equal(cleanCategoryName("\u00a0Home\u00a0"), "\u00a0Home\u00a0");
});

test("only the named PostgreSQL unique index error is treated as a category-name conflict", () => {
  assert.equal(isCategoryNameUniqueViolation({ code: "23505", message: "duplicate key categories_normalized_name_key" }), true);
  assert.equal(isCategoryNameUniqueViolation({ code: "23505", message: "duplicate key categories_slug_key" }), false);
  assert.equal(isCategoryNameUniqueViolation({ code: "42501", message: "permission denied" }), false);
  assert.equal(isCategoryNameUniqueViolation(null), false);
});
