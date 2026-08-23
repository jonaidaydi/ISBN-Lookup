import test from "node:test";
import assert from "node:assert/strict";
import {isValidIsbn, mergeBookData, normalizeIsbn} from "../src/isbn-lookup.mjs";

test("normalizes and validates ISBN 10 and ISBN 13", () => {
  assert.equal(normalizeIsbn("978-0-306-40615-7"), "9780306406157");
  assert.equal(isValidIsbn("978-0-306-40615-7"), true);
  assert.equal(isValidIsbn("0-8044-2957-X"), true);
  assert.equal(isValidIsbn("9780000000000"), false);
});

test("combines Google Books and Open Library metadata", () => {
  const google = {
    volumeInfo: {
      title: "Example Book", authors: ["Ada Example"], publisher: "Sample Press", publishedDate: "2026-01-01",
      description: "A useful summary.", industryIdentifiers: [{identifier: "9780306406157"}], pageCount: 320,
      categories: ["Technology"], averageRating: 4.4, ratingsCount: 25, language: "en",
      imageLinks: {thumbnail: "http://books.google.com/cover.jpg"}, previewLink: "https://books.google.com/preview", printType: "BOOK"
    },
    saleInfo: {country: "DE", retailPrice: {amount: 19.99, currencyCode: "EUR"}},
    accessInfo: {epub: {isAvailable: true}, pdf: {isAvailable: false}}
  };
  const library = {
    edition: {isbn_13: ["9780306406157"]},
    search: {first_publish_year: 2025, edition_count: 4, ratings_average: 4.1, ratings_count: 70},
    work: {subjects: ["Computing"]}, authorNames: ["Fallback Author"]
  };
  const book = mergeBookData("9780306406157", google, library);
  assert.equal(book.title, "Example Book");
  assert.deepEqual(book.authors, ["Ada Example"]);
  assert.equal(book.pages, 320);
  assert.equal(book.rating.average, 4.4);
  assert.equal(book.price.amount, 19.99);
  assert.equal(book.coverUrl.startsWith("https://"), true);
  assert.deepEqual(book.sources, ["Google Books", "Open Library"]);
});

test("uses Open Library when Google Books has no result", () => {
  const library = {
    edition: {title: "Library Only", number_of_pages: 144, publishers: ["Open Press"]},
    search: {ratings_average: 3.8, ratings_count: 8},
    work: {description: "Library summary", subjects: ["Reference"]},
    authorNames: ["Library Author"]
  };
  const book = mergeBookData("9780306406157", null, library);
  assert.equal(book.title, "Library Only");
  assert.deepEqual(book.authors, ["Library Author"]);
  assert.equal(book.description, "Library summary");
  assert.equal(book.price, null);
});
