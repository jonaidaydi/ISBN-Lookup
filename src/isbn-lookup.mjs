const GOOGLE_BOOKS_URL = "https://www.googleapis.com/books/v1/volumes";
const OPEN_LIBRARY_URL = "https://openlibrary.org";
const REQUEST_TIMEOUT_MS = 7500;

export function normalizeIsbn(value) {
  return String(value || "").replace(/[^0-9X]/gi, "").toUpperCase();
}

export function isValidIsbn(value) {
  const isbn = normalizeIsbn(value);
  const valid13 = /^\d{13}$/.test(isbn)
    && [...isbn].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0) % 10 === 0;
  const valid10 = /^\d{9}[\dX]$/.test(isbn)
    && [...isbn].reduce((sum, digit, index) => sum + (digit === "X" ? 10 : Number(digit)) * (10 - index), 0) % 11 === 0;
  return valid10 || valid13;
}

function compact(values) {
  return [...new Set((values || []).filter(Boolean).map((value) => String(value).trim()).filter(Boolean))];
}

function textValue(value) {
  if (typeof value === "string") return value.trim();
  if (value && typeof value.value === "string") return value.value.trim();
  return "";
}

function secureUrl(value) {
  return value ? String(value).replace(/^http:\/\//i, "https://") : null;
}

async function fetchJson(url, fetchImpl = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "ISBN-Lookup/1.0 (https://github.com/jonaidaydi/ISBN-Lookup)"
      }
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Book service returned HTTP ${response.status}.`);
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function googleIsbnMatches(item, isbn) {
  return (item?.volumeInfo?.industryIdentifiers || []).some(({identifier}) => normalizeIsbn(identifier) === isbn);
}

export async function fetchGoogleBook(isbn, {fetchImpl = fetch, apiKey = ""} = {}) {
  const params = new URLSearchParams({q: `isbn:${isbn}`, maxResults: "5", printType: "books", projection: "full"});
  if (apiKey) params.set("key", apiKey);
  const data = await fetchJson(`${GOOGLE_BOOKS_URL}?${params}`, fetchImpl);
  const items = data?.items || [];
  return items.find((item) => googleIsbnMatches(item, isbn)) || items[0] || null;
}

async function fetchOpenLibrarySearch(isbn, fetchImpl) {
  const fields = [
    "key", "title", "subtitle", "author_name", "publisher", "first_publish_year", "publish_date",
    "language", "number_of_pages_median", "cover_i", "subject", "ratings_average", "ratings_count",
    "edition_count", "ebook_access", "public_scan_b"
  ].join(",");
  const params = new URLSearchParams({q: `isbn:${isbn}`, fields, limit: "1", mode: "everything"});
  const data = await fetchJson(`${OPEN_LIBRARY_URL}/search.json?${params}`, fetchImpl);
  return data?.docs?.[0] || null;
}

export async function fetchOpenLibraryBook(isbn, {fetchImpl = fetch} = {}) {
  const [editionResult, searchResult] = await Promise.allSettled([
    fetchJson(`${OPEN_LIBRARY_URL}/isbn/${encodeURIComponent(isbn)}.json`, fetchImpl),
    fetchOpenLibrarySearch(isbn, fetchImpl)
  ]);
  const edition = editionResult.status === "fulfilled" ? editionResult.value : null;
  const search = searchResult.status === "fulfilled" ? searchResult.value : null;
  if (!edition && !search && editionResult.status === "rejected" && searchResult.status === "rejected") throw editionResult.reason;

  const workKey = edition?.works?.[0]?.key || search?.key;
  let work = null;
  if (workKey) {
    try {
      work = await fetchJson(`${OPEN_LIBRARY_URL}${workKey}.json`, fetchImpl);
    } catch {
      work = null;
    }
  }

  const authorKeys = compact([
    ...(edition?.authors || []).map((author) => author.key),
    ...(work?.authors || []).map((author) => author.author?.key || author.key)
  ]).slice(0, 8);
  let authorNames = compact(search?.author_name || []);
  if (!authorNames.length && authorKeys.length) {
    const authors = await Promise.allSettled(authorKeys.map((key) => fetchJson(`${OPEN_LIBRARY_URL}${key}.json`, fetchImpl)));
    authorNames = compact(authors.map((result) => result.status === "fulfilled" ? result.value?.name : null));
  }

  if (!edition && !search && !work) return null;
  return {edition, search, work, authorNames};
}

function parseGoogle(item) {
  if (!item) return null;
  const info = item.volumeInfo || {};
  const sale = item.saleInfo || {};
  const access = item.accessInfo || {};
  const price = sale.retailPrice || sale.listPrice;
  const images = info.imageLinks || {};
  return {
    title: info.title,
    subtitle: info.subtitle,
    authors: compact(info.authors),
    description: textValue(info.description),
    publisher: info.publisher,
    publishedDate: info.publishedDate,
    pages: info.pageCount || info.printedPageCount,
    language: info.language,
    categories: compact([...(info.categories || []), info.mainCategory]),
    rating: Number.isFinite(info.averageRating) ? {average: info.averageRating, count: info.ratingsCount || 0, source: "Google Books"} : null,
    price: Number.isFinite(price?.amount) ? {amount: price.amount, currency: price.currencyCode, country: sale.country, source: "Google Books"} : null,
    coverUrl: secureUrl(images.extraLarge || images.large || images.medium || images.small || images.thumbnail || images.smallThumbnail),
    identifiers: compact((info.industryIdentifiers || []).map(({identifier}) => identifier)),
    dimensions: info.dimensions || null,
    printType: info.printType,
    formats: {
      ebook: Boolean(sale.isEbook),
      epub: Boolean(access.epub?.isAvailable),
      pdf: Boolean(access.pdf?.isAvailable),
      viewability: access.viewability || null
    },
    links: {
      preview: secureUrl(info.previewLink || access.webReaderLink),
      buy: secureUrl(sale.buyLink),
      details: secureUrl(info.canonicalVolumeLink || info.infoLink)
    }
  };
}

function parseOpenLibrary(data, isbn) {
  if (!data) return null;
  const {edition = {}, search = {}, work = {}, authorNames = []} = data;
  const coverId = search.cover_i || edition.covers?.[0] || work.covers?.[0];
  return {
    title: edition.title || search.title || work.title,
    subtitle: edition.subtitle || search.subtitle,
    authors: compact(authorNames),
    description: textValue(work.description) || textValue(edition.description) || textValue(work.first_sentence),
    publisher: compact([...(edition.publishers || []), ...(search.publisher || [])])[0],
    publishedDate: edition.publish_date || search.publish_date?.[0] || (search.first_publish_year ? String(search.first_publish_year) : null),
    firstPublished: search.first_publish_year || null,
    pages: edition.number_of_pages || search.number_of_pages_median || null,
    language: edition.languages?.[0]?.key?.split("/").pop() || search.language?.[0] || null,
    categories: compact([...(work.subjects || []), ...(search.subject || [])]).slice(0, 12),
    rating: Number.isFinite(search.ratings_average) ? {average: search.ratings_average, count: search.ratings_count || 0, source: "Open Library"} : null,
    coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg?default=false` : null,
    identifiers: compact([isbn, ...(edition.isbn_10 || []), ...(edition.isbn_13 || [])]),
    editions: search.edition_count || null,
    formats: {ebook: search.ebook_access && search.ebook_access !== "no_ebook", epub: false, pdf: false, viewability: search.public_scan_b ? "FULL_PUBLIC_DOMAIN" : null},
    links: {openLibrary: `${OPEN_LIBRARY_URL}/isbn/${encodeURIComponent(isbn)}`}
  };
}

export function mergeBookData(isbn, googleItem, openLibraryData) {
  const google = parseGoogle(googleItem);
  const library = parseOpenLibrary(openLibraryData, isbn);
  if (!google && !library) return null;
  const preferred = google || library;
  const fallback = library || google;
  return {
    isbn,
    title: preferred.title || fallback.title || "Untitled book",
    subtitle: preferred.subtitle || fallback.subtitle || null,
    authors: preferred.authors?.length ? preferred.authors : fallback.authors || [],
    description: preferred.description || fallback.description || null,
    publisher: preferred.publisher || fallback.publisher || null,
    publishedDate: preferred.publishedDate || fallback.publishedDate || null,
    firstPublished: library?.firstPublished || null,
    pages: preferred.pages || fallback.pages || null,
    language: preferred.language || fallback.language || null,
    categories: compact([...(google?.categories || []), ...(library?.categories || [])]).slice(0, 10),
    rating: google?.rating || library?.rating || null,
    price: google?.price || null,
    coverUrl: google?.coverUrl || library?.coverUrl || null,
    identifiers: compact([...(google?.identifiers || []), ...(library?.identifiers || []), isbn]),
    dimensions: google?.dimensions || null,
    printType: google?.printType || null,
    editions: library?.editions || null,
    formats: {
      ebook: Boolean(google?.formats?.ebook || library?.formats?.ebook),
      epub: Boolean(google?.formats?.epub),
      pdf: Boolean(google?.formats?.pdf),
      viewability: google?.formats?.viewability || library?.formats?.viewability || null
    },
    links: {...library?.links, ...google?.links},
    sources: compact([google && "Google Books", library && "Open Library"])
  };
}

export async function lookupBook(value, options = {}) {
  const isbn = normalizeIsbn(value);
  if (!isValidIsbn(isbn)) throw new TypeError("Invalid ISBN.");
  const [googleResult, libraryResult] = await Promise.allSettled([
    fetchGoogleBook(isbn, options),
    fetchOpenLibraryBook(isbn, options)
  ]);
  if (googleResult.status === "rejected" && libraryResult.status === "rejected") throw new Error("Book services are unavailable right now.");
  return mergeBookData(
    isbn,
    googleResult.status === "fulfilled" ? googleResult.value : null,
    libraryResult.status === "fulfilled" ? libraryResult.value : null
  );
}
