# Tour Package Registration

A responsive tour-package registration web application built with **HTML, CSS, JavaScript, jQuery and PHP**.

The traveller fills in a registration form, picks a tour package, and on **Confirm Registration** the details are validated in the browser with jQuery, sent to PHP with AJAX, and returned as a beautifully formatted confirmation receipt that is displayed in the browser and can be printed / saved as PDF.

## Live demo (GitHub Pages)

**https://4pa24cs005-lab.github.io/Tour-Package-Registration/demo.html**

`demo.html` is a static preview that generates the confirmation receipt in the browser so it can be hosted on GitHub Pages. GitHub Pages does not execute PHP, so registrations are not saved there. For real server-side processing use `index.html` with PHP (below).

## Vercel (live PHP deployment)

**https://tour-package-registration.vercel.app**

`vercel.json` routes `/process.php` to `api/process.php`, which runs the same PHP application through the community `vercel-php` runtime. The Vercel project is connected to this GitHub repo, so every push to `main` deploys automatically. Note that Vercel's serverless filesystem is read-only, so `data/registrations.json` is not persisted there; use the local PHP server if you need saved registrations.

## Features

- Four tour packages with live price calculation and a sticky booking summary
- Client-side (jQuery) and server-side (PHP) validation with inline error messages
- AJAX submission — the page never reloads on success
- Styled confirmation receipt with booking ID, traveller details, trip details and a payment breakdown
- `Print / Save as PDF` button with a dedicated print stylesheet
- Registrations saved to `data/registrations.json`
- Graceful non-AJAX fallback: a plain HTML form POST returns a full confirmation page
- jQuery is included locally, so the app works without an internet connection (fonts load from Google Fonts when online)

## Run locally

### Option 1 — PHP built-in server

```bash
cd Tour-Package-Registration
php -S localhost:8000
```

Open <http://localhost:8000/index.html>.

### Option 2 — XAMPP / WAMP

1. Copy this folder into `htdocs` (XAMPP) or `www` (WAMP).
2. Start Apache.
3. Open <http://localhost/Tour-Package-Registration/index.html>.

> PHP 7.4 or newer is recommended. No database setup is required.

## Project structure

```
index.html          Registration form + success panel (PHP backend)
demo.html           Static browser-only demo for GitHub Pages
process.php         Validation, sanitisation, pricing, receipt generation, JSON storage
css/style.css       Layout, theme, responsive rules and print stylesheet
js/script.js        jQuery validation, live summary, AJAX submission, print/reset actions
js/jquery.min.js    Bundled jQuery 3.7.1
data/               Generated registrations.json (created on first successful submission)
```

## Pricing rule

`(package price + room upgrade) × travellers + 5% taxes`

| Package | Price / person |
|---|---:|
| Himalayan Escape | ₹14,999 |
| Coastal Bliss | ₹11,999 |
| Heritage Trail | ₹13,499 |
| Wildlife Safari | ₹18,999 |

Room upgrades: private room ₹2,500 / person, suite ₹5,000 / person, twin sharing included.
