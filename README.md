# ISBN Lookup

English | [Deutsch](README.de.md)

A fast, installable book metadata explorer with the black and orange interface of QR Generator 2.0. Enter an ISBN 10 or ISBN 13 to retrieve the richest public information available for that edition.

## Preview

![ISBN Lookup](docs/screenshots/isbn-lookup.png)

## Features

1. ISBN 10 and ISBN 13 validation
2. Automatic removal of spaces and hyphens
3. Covers, titles, subtitles and authors
4. Summaries, publishers, publication dates and page counts
5. Languages, categories, identifiers and edition counts
6. Public star ratings and rating counts when available
7. Price information when supplied by Google Books for the edition and country
8. Links to previews, book details and Open Library
9. Combined results from Google Books and Open Library
10. Responsive desktop, Android and iPhone interface
11. Installable PWA with an offline application shell
12. Server side API key protection, caching and rate limiting

## Run locally

Node.js 18 or newer is required.

```powershell
npm install
npm run check
npm start
```

Open `http://localhost:3000`.

## Google Books API key

Open Library works without an account. A Google Books API key is recommended for broader metadata and available price information. Copy `.env.example` to `.env` and add the key only there:

```env
PORT=3000
GOOGLE_BOOKS_API_KEY=replace-with-your-private-key
```

Never place the key in `index.html`, browser JavaScript or a public commit.

## Data quality

Metadata differs between editions and countries. A valid ISBN confirms only the checksum. It does not guarantee that every public catalog contains a cover, description, rating or current price. Missing values are labelled honestly instead of being guessed.

Retailer prices such as those from individual bookshops are not scraped. A price is displayed only when an official catalog response supplies one.

## Privacy

The application sends only the entered ISBN from its server to Google Books and Open Library. It contains no analytics, advertising, accounts or tracking scripts. The optional Google Books API key stays on the server.

## Deployment

This project needs a Node.js host because external catalog requests and cover images are handled by the included server. For PM2:

```bash
npm ci --omit=dev
pm2 start ecosystem.config.cjs
pm2 save
```

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
