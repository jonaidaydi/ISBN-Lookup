# ISBN Lookup

[English](README.md) | Deutsch

Ein schneller und installierbarer Explorer für Buchdaten im schwarzen und orangenen Design von QR Generator 2.0. Eine ISBN 10 oder ISBN 13 genügt, um möglichst vollständige öffentliche Informationen zur jeweiligen Ausgabe abzurufen.

## Vorschau

![ISBN Lookup](docs/screenshots/isbn-lookup.png)

## Funktionen

1. Prüfung von ISBN 10 und ISBN 13
2. Automatische Entfernung von Leerzeichen und Bindestrichen
3. Cover, Titel, Untertitel und Autoren
4. Zusammenfassungen, Verlage, Erscheinungsdaten und Seitenzahlen
5. Sprachen, Kategorien, Kennungen und Anzahl der Ausgaben
6. Öffentliche Sternebewertungen und Bewertungsanzahl, sofern vorhanden
7. Preisangaben, wenn Google Books sie für Ausgabe und Land bereitstellt
8. Links zu Vorschauen, Buchdetails und Open Library
9. Zusammengeführte Ergebnisse aus Google Books und Open Library
10. Responsive Oberfläche für Desktop, Android und iPhone
11. Installierbare PWA mit offline verfügbarem App Grundgerüst
12. Geschützter API Schlüssel auf dem Server, Cache und Ratenbegrenzung

## Lokal starten

Node.js 18 oder neuer wird benötigt.

```powershell
npm install
npm run check
npm start
```

Danach `http://localhost:3000` öffnen.

## Google Books API Schlüssel

Open Library funktioniert ohne Benutzerkonto. Für eine bessere Abdeckung und verfügbare Preisangaben wird ein Google Books API Schlüssel empfohlen. `.env.example` nach `.env` kopieren und den Schlüssel ausschließlich dort eintragen:

```env
PORT=3000
GOOGLE_BOOKS_API_KEY=privaten-schluessel-hier-eintragen
```

Der Schlüssel gehört niemals in `index.html`, Browser JavaScript oder einen öffentlichen Commit.

## Datenqualität

Buchdaten unterscheiden sich je nach Ausgabe und Land. Eine gültige ISBN bestätigt nur die Prüfsumme. Sie garantiert nicht, dass jeder öffentliche Katalog ein Cover, eine Beschreibung, Bewertung oder einen aktuellen Preis enthält. Fehlende Werte werden klar gekennzeichnet und nicht erfunden.

Preise einzelner Buchhändler werden nicht aus deren Webseiten ausgelesen. Ein Preis erscheint nur, wenn eine offizielle Katalogantwort ihn bereitstellt.

## Datenschutz

Die Anwendung sendet ausschließlich die eingegebene ISBN vom eigenen Server an Google Books und Open Library. Sie enthält keine Analysewerkzeuge, Werbung, Benutzerkonten oder Tracking Skripte. Der optionale Google Books API Schlüssel bleibt auf dem Server.

## Bereitstellung

Das Projekt benötigt einen Node.js Host, weil externe Kataloganfragen und Coverbilder über den enthaltenen Server verarbeitet werden. Beispiel für PM2:

```bash
npm ci --omit=dev
pm2 start ecosystem.config.cjs
pm2 save
```

## Lizenz

Dieses Projekt steht unter der MIT Lizenz. Weitere Informationen enthält [LICENSE](LICENSE).
