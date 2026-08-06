# NICA Team Site

A mobile-first static website for publishing NICA team information, practice locations, photos, and schedules. The site loads editable content from `content.md` at runtime, so most updates do not require changing HTML, CSS, or JavaScript.

## Local preview

Opening `index.html` through `file://` will not work because browsers block fetching `content.md` from the local filesystem.

```powershell
npm install
npm start
```

Open <http://localhost:4173>.

Run the browser tests with:

```powershell
npx playwright install chromium
npm test
```

The deployed website does not require Node.js or a build step. Node is used only for local preview and testing.

## Content workflow

Edit `content.md`, preserve its heading and table names, and publish it alongside the static site. The browser requests the file without using its local cache.

A content-only publish can change:

- Text and links
- Team and event colors
- Practice recurrence and cancellations
- Individually dated events
- References to images that are already hosted

A new image must be added under `images/` and published with the updated `content.md`.

## Site settings

The `Site Settings` table accepts these keys:

| Key | Purpose |
| --- | --- |
| `team-name` | Team name shown in the footer |
| `page-title` | Browser tab title |
| `hero-title` | Text over the hero image |
| `hero-image` | Filename under `images/` |
| `hero-title-color` | Six-digit hex color |
| `hero-font` | `athletic`, `modern`, or `classic` |
| `theme-primary` | Primary six-digit hex color |
| `theme-secondary` | Secondary six-digit hex color |
| `theme-tertiary` | Tertiary six-digit hex color |
| `field-practice-color` | Calendar color for field practices |
| `trail-ride-color` | Calendar color for trail rides |
| `race-pre-ride-color` | Calendar color for race pre-rides |
| `race-color` | Calendar color for races |
| `locations-label` | Location accordion label |
| `calendar-label` | Calendar accordion label |
| `timezone-label` | Team-local timezone notice |
| `contact-label` | Footer contact-link text |
| `contact-url` | `https`, `http`, or `mailto` URL |
| `copyright` | Copyright owner text |

Colors must use the format `#RRGGBB`. The defaults are based on IL NICA's primary `#3A5DAE`, secondary `#7BAFD4`, and tertiary `#7566A0` colors.

## Markdown and tables

The Description and location descriptions support:

- Paragraphs
- `**strong text**`
- `*emphasis*`
- Markdown links

Raw HTML is sanitized and unsupported elements are removed. Structured sections must retain the column names shown in the sample `content.md`. Escape a literal table pipe as `\|`.

Image values must be filenames, not paths or remote URLs. Supported extensions are AVIF, GIF, JPEG, PNG, SVG, and WebP. Alt text is optional; omit it only when an image is decorative.

## Gallery

List gallery images in display order:

```markdown
| Image | Alt Text |
| --- | --- |
| team-photo.webp | Riders gathered before practice |
```

The carousel uses a centered 16:9 crop, rotates every five seconds, supports touch and keyboard controls, pauses when appropriate, and respects reduced-motion preferences.

## Locations

Provide exactly the `field` and `trail` location types:

```markdown
| Type | Image | Alt Text | Description | Map URL |
| --- | --- | --- | --- | --- |
| field | field-map.webp | Field map | **Field Practice** meets by the west lot. | https://maps.example/ |
```

Map URLs are optional. Location cards stack on narrow screens and appear side by side when space allows.

## Field practice recurrence

Use one row per recurring rule. Dates are inclusive, times use 24-hour `HH:MM` format, and multiple weekdays are comma-separated.

```markdown
| Rule ID | Start Date | End Date | Weekdays | Start Time | End Time | Title | Location | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fall-practice | 2026-08-11 | 2026-10-20 | Tuesday, Thursday | 17:30 | 19:00 | Field Practice | Community Park | Bring water. |
```

Cancel one occurrence by matching its rule ID:

```markdown
| Rule ID | Date |
| --- | --- |
| fall-practice | 2026-09-08 |
```

A recurrence rule may span no more than three years.

## Individually dated events

Trail Rides, Race Pre-Rides, and Races use the same columns:

```markdown
| Date | Start Time | End Time | Title | Location | Notes |
| --- | --- | --- | --- | --- | --- |
| 2026-09-20 | 08:00 | 14:00 | Lakeview Challenge | Lakeview | Check category start times. |
```

The date, start time, and title are required. End time, location, and notes are optional. Events with notes display an asterisk and open an accessible read-only detail dialog when selected.

Times are displayed as team-local wall-clock times and are not converted using the visitor's device timezone.

## Social and parent links

Social links are configured in `content.md`:

```markdown
| Platform | Label | URL |
| --- | --- | --- |
| instagram | Instagram | https://www.instagram.com/example |
```

Facebook and Instagram have built-in icons; other platform names use a generic link icon.

The footer always links to Illinois NICA and National NICA. Authorized organization logos can be added at:

- `icons/illinois-nica.svg`
- `icons/nica.svg`

Until those files exist, the accessible text labels remain visible.

## Validation and failure behavior

The content parser validates headings, columns, filenames, dates, times, colors, URLs, and recurrence rules. A malformed section displays a friendly unavailable message without preventing unrelated sections from rendering. Detailed diagnostics are written to the browser console.

Missing images are isolated and replaced with a placeholder. A single gallery image is displayed without carousel controls, and an empty gallery displays a friendly message.

## Runtime libraries

Pinned browser bundles and their licenses are committed under `vendor/`:

- FullCalendar 6.1.19
- Marked 18.0.7
- DOMPurify 3.4.12

The site does not use runtime CDNs, external fonts, analytics, or visitor tracking.

## Deployment

The repository contains deployable static files but intentionally includes no hosting configuration. Publish the repository contents using the static hosting service and workflow of your choice.
