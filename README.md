# Digital Closet

A personal app that holds a photo and details for every piece of clothing, shoes and accessories I own, so I can see my whole wardrobe in one place, find things fast, and decide what to wear, buy or give away.

It is a web app that runs in the phone's browser and can be added to the home screen, so it works on iPhone and Android without an app store. It also works offline after the first visit.

**Live app:** https://lahavpelts.github.io/digitalCloset/

![tests](https://github.com/LahavPelts/digitalCloset/actions/workflows/tests.yml/badge.svg)

<img src="assets/screenshot.png" width="300" alt="Digital Closet on a phone, with sample items" />

## What it does (Phase 1)

- **Closet grid:** every item as a photo, newest first. Category tabs with counts across the top, a search box, and a Filters panel for color, season, occasion and status, plus sorting by newest, most worn, least worn or name.
- **Add item:** take or choose a photo, pick a category, and save. Name, main and second color, seasons, occasions, brand, size, price, purchase date, status, times worn and notes are optional.
- **Item page:** the large photo and all details, a **Wore it today** button (with undo) that counts wears, and cost per wear once a price and wears are in. Edit and delete from here; delete asks first.
- **Status tags:** items that are in the laundry, lent out or set aside to donate show a tag on their photo.
- **Saved on the device:** items and photos are kept in the browser's storage (IndexedDB). Photos are shrunk to 1280 px before saving, so a closet of hundreds of items stays small and fast.
- **Backup and restore:** download the whole closet, photos included, as one file, and restore it on another phone or browser.

## Use it on your phone

Turn on GitHub Pages for this repository once:

1. On GitHub, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, and save.
3. After a minute, the same page shows the app's address, which looks like `https://lahavpelts.github.io/digitalCloset/`.

Then open that link on your phone and add it to the home screen:

- **iPhone (Safari):** tap Share, then **Add to Home Screen**.
- **Android (Chrome):** tap the ⋮ menu, then **Add to Home screen** or **Install app**.

## Your data

Everything stays in the browser on the device you use. Nothing is uploaded anywhere. That also means:

- Clearing the browser's website data deletes the closet.
- Each phone or browser has its own closet.

Use the download button at the top right of the app to save a backup now and then, and **Restore from backup** to move your closet to a new phone.

## Run it on a computer

No build step or install is needed. From the project folder:

```sh
python3 -m http.server 8080
```

Then open http://localhost:8080. (Opening `index.html` directly as a file won't work, because browsers block JavaScript modules and offline support on `file://` pages.)

## Tests

The filtering, sorting and item rules have unit tests that run with Node.js 18 or newer:

```sh
npm test
```

## Project layout

```
index.html            page structure and dialogs
css/styles.css        all styles, light and dark mode
js/app.js             screens, navigation and events
js/item.js            item fields, defaults and validation
js/filters.js         search, filters and sorting
js/db.js              saving items in IndexedDB
js/image.js           shrinking photos before saving
js/backup.js          backup files
js/constants.js       categories, colors, seasons, occasions, statuses
sw.js                 offline support
manifest.webmanifest  home screen name and icons
tests/                unit tests
```

## Next phases

- **Phase 2, outfits:** an outfit builder, saved outfits, and logging what I wore each day, which updates times worn.
- **Phase 3, smarter features:** a stats page and donate suggestions, outfit suggestions based on weather and occasion, automatic background removal from photos, and packing lists for trips.
