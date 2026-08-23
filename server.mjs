import "dotenv/config";
import express from "express";
import helmet from "helmet";
import {rateLimit} from "express-rate-limit";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {isValidIsbn, lookupBook, normalizeIsbn} from "./src/isbn-lookup.mjs";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number.parseInt(process.env.PORT || "3000", 10);
const lookupLimiter = rateLimit({windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: "draft-8"});
const bookCache = new Map();
const coverCache = new Map();
const CACHE_TTL = 6 * 60 * 60 * 1000;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      workerSrc: ["'self'"],
      manifestSrc: ["'self'"]
    }
  }
}));

app.get("/api/isbn/:isbn/cover", async (request, response) => {
  const isbn = normalizeIsbn(request.params.isbn);
  const cover = coverCache.get(isbn);
  if (!cover || Date.now() - cover.createdAt >= CACHE_TTL) return response.sendStatus(404);

  try {
    const url = new URL(cover.url);
    const allowedHosts = new Set(["books.google.com", "books.googleusercontent.com", "covers.openlibrary.org"]);
    if (url.protocol !== "https:" || !allowedHosts.has(url.hostname)) return response.sendStatus(404);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7500);
    let imageResponse;
    try {
      imageResponse = await fetch(url, {signal: controller.signal, headers: {Accept: "image/*"}});
    } finally {
      clearTimeout(timeout);
    }
    const contentType = imageResponse.headers.get("content-type") || "";
    if (!imageResponse.ok || !contentType.startsWith("image/")) return response.sendStatus(404);
    const bytes = Buffer.from(await imageResponse.arrayBuffer());
    if (bytes.length > 5 * 1024 * 1024) return response.sendStatus(413);
    response.set({"Content-Type": contentType, "Cache-Control": "public, max-age=21600"});
    return response.send(bytes);
  } catch {
    return response.sendStatus(404);
  }
});

app.get("/api/isbn/:isbn", lookupLimiter, async (request, response) => {
  const isbn = normalizeIsbn(request.params.isbn);
  if (!isValidIsbn(isbn)) return response.status(400).json({error: "Enter a valid ISBN 10 or ISBN 13."});

  const cached = bookCache.get(isbn);
  if (cached && Date.now() - cached.createdAt < CACHE_TTL) return response.json(cached.value);

  try {
    const book = await lookupBook(isbn, {apiKey: process.env.GOOGLE_BOOKS_API_KEY || ""});
    if (!book) return response.status(404).json({error: "No public book information was found for this valid ISBN."});
    if (book.coverUrl) {
      coverCache.set(isbn, {createdAt: Date.now(), url: book.coverUrl});
      book.coverUrl = `/api/isbn/${isbn}/cover`;
    }
    const value = {book};
    bookCache.set(isbn, {createdAt: Date.now(), value});
    if (bookCache.size > 200) bookCache.delete(bookCache.keys().next().value);
    return response.json(value);
  } catch (error) {
    console.error("ISBN lookup failed:", error.message);
    return response.status(502).json({error: "Book information could not be loaded right now. Please try again."});
  }
});

app.use(express.static(dirname, {extensions: ["html"], maxAge: "1h"}));
app.get("/", (_request, response) => response.sendFile(path.join(dirname, "index.html")));
app.use((_request, response) => response.status(404).sendFile(path.join(dirname, "offline.html")));

app.listen(port, "0.0.0.0", () => {
  console.log(`ISBN Lookup is running at http://localhost:${port}`);
});
