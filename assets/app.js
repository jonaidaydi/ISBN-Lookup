if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
}

function normalizeIsbn(value) {
  return String(value || "").replace(/[^0-9X]/gi, "").toUpperCase();
}

function isValidIsbn(value) {
  const isbn = normalizeIsbn(value);
  const valid13 = /^\d{13}$/.test(isbn)
    && [...isbn].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0) % 10 === 0;
  const valid10 = /^\d{9}[\dX]$/.test(isbn)
    && [...isbn].reduce((sum, digit, index) => sum + (digit === "X" ? 10 : Number(digit)) * (10 - index), 0) % 11 === 0;
  return valid10 || valid13;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function safeLink(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function languageName(code) {
  if (!code) return "Not listed";
  try {
    return new Intl.DisplayNames([navigator.language || "en"], {type: "language"}).of(code) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function priceText(price) {
  if (!price?.currency || !Number.isFinite(price.amount)) return "Not listed";
  try {
    return new Intl.NumberFormat(navigator.language || "en", {style: "currency", currency: price.currency}).format(price.amount);
  } catch {
    return `${price.amount} ${price.currency}`;
  }
}

function appendFact(grid, label, value, highlight = false) {
  const item = element("div", `book-fact${highlight ? " book-fact-highlight" : ""}`);
  item.append(element("span", "book-fact-label", label), element("strong", "book-fact-value", value || "Not listed"));
  grid.append(item);
}

function renderBook(book) {
  const result = document.querySelector("#book-result");
  result.replaceChildren();
  result.hidden = false;

  const media = element("div", "book-media");
  const cover = element("div", "book-cover");
  const fallback = element("div", "cover-fallback", "No cover");
  cover.append(fallback);
  if (book.coverUrl) {
    const image = element("img");
    image.src = book.coverUrl;
    image.alt = `Cover of ${book.title}`;
    image.addEventListener("load", () => fallback.remove());
    image.addEventListener("error", () => image.remove());
    cover.append(image);
  }
  media.append(cover);

  const content = element("article", "book-content");
  const topLine = element("div", "book-topline");
  topLine.append(element("span", "book-isbn", `ISBN ${book.isbn}`));
  if (book.printType) topLine.append(element("span", "book-type", book.printType.toLowerCase()));
  content.append(topLine, element("h2", "book-title", book.title));
  if (book.subtitle) content.append(element("p", "book-subtitle", book.subtitle));
  content.append(element("p", "book-authors", book.authors?.length ? `by ${book.authors.join(", ")}` : "Author not listed"));

  const rating = element("div", "rating-row");
  if (book.rating) {
    const rounded = Math.max(0, Math.min(5, Math.round(book.rating.average)));
    const stars = element("span", "stars", `${"★".repeat(rounded)}${"☆".repeat(5 - rounded)}`);
    stars.setAttribute("aria-label", `${book.rating.average.toFixed(1)} out of 5 stars`);
    rating.append(stars, element("strong", "", book.rating.average.toFixed(1)), element("span", "", `${book.rating.count || 0} ratings`));
  } else {
    rating.append(element("span", "stars stars-empty", "☆☆☆☆☆"), element("span", "", "No public rating"));
  }
  content.append(rating);

  if (book.categories?.length) {
    const chips = element("div", "book-chips");
    for (const category of book.categories.slice(0, 7)) chips.append(element("span", "book-chip", category));
    content.append(chips);
  }

  const facts = element("div", "book-facts");
  appendFact(facts, "Price", priceText(book.price), true);
  appendFact(facts, "Pages", book.pages ? String(book.pages) : null);
  appendFact(facts, "Publisher", book.publisher);
  appendFact(facts, "Published", book.publishedDate);
  appendFact(facts, "Language", languageName(book.language));
  appendFact(facts, "Editions", book.editions ? String(book.editions) : null);
  content.append(facts);

  const summary = element("section", "book-summary");
  summary.append(element("p", "eyebrow", "Summary"), element("p", "", book.description || "No public summary is available for this edition."));
  content.append(summary);

  const details = [];
  if (book.identifiers?.length) details.push(`Identifiers: ${book.identifiers.join(", ")}`);
  if (book.dimensions) details.push(`Size: ${Object.values(book.dimensions).join(" × ")}`);
  if (book.firstPublished) details.push(`First published: ${book.firstPublished}`);
  const formats = [book.formats?.ebook && "eBook", book.formats?.epub && "EPUB", book.formats?.pdf && "PDF"].filter(Boolean);
  if (formats.length) details.push(`Available formats: ${formats.join(", ")}`);
  if (details.length) {
    const detailGrid = element("div", "book-details");
    for (const detail of details) detailGrid.append(element("p", "", detail));
    content.append(detailGrid);
  }

  const actions = element("div", "book-actions");
  const labels = {preview: "Preview", buy: "Buy on Google Books", details: "Google Books", openLibrary: "Open Library"};
  for (const [key, label] of Object.entries(labels)) {
    const href = safeLink(book.links?.[key]);
    if (!href) continue;
    const link = element("a", key === "preview" ? "primary-button action-button" : "secondary-button", label);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    actions.append(link);
  }
  if (actions.childElementCount) content.append(actions);
  content.append(element("p", "source-note", `Sources: ${book.sources.join(" and ")}. Prices, ratings and availability can vary by country and edition.`));
  result.append(media, content);
  result.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
}

const form = document.querySelector("#isbn-form");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = document.querySelector("#isbn");
  const status = document.querySelector("#isbn-status");
  const button = form.querySelector("button[type='submit']");
  const isbn = normalizeIsbn(input.value);

  if (!isValidIsbn(isbn)) {
    status.textContent = "This is not a valid ISBN 10 or ISBN 13.";
    status.dataset.state = "error";
    document.querySelector("#book-result").hidden = true;
    return;
  }

  input.value = isbn;
  button.disabled = true;
  button.textContent = "Searching...";
  status.textContent = "Searching public book catalogs...";
  status.dataset.state = "";
  try {
    const response = await fetch(`./api/isbn/${encodeURIComponent(isbn)}`, {headers: {Accept: "application/json"}});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Book information could not be loaded.");
    renderBook(data.book);
    status.textContent = "Book found.";
    status.dataset.state = "success";
  } catch (error) {
    document.querySelector("#book-result").hidden = true;
    status.textContent = error.message || "Book information could not be loaded.";
    status.dataset.state = "error";
  } finally {
    button.disabled = false;
    button.textContent = "Find book";
  }
});
