# Capture API — Endpoint Documentation

## Usage and Referencing routes

- **Direct API Base URL:** `http://localhost:3001`
- **Capture Web Proxy Base URL:** `/api` (Vite proxies `/api/*` → `http://localhost:3001/*`)
- **Routes are appended to the base by the routers and the endpoints**

---

## Records API - api-routes/records.ts

Reference documentation for the `/records` routes implemented in [`src/api-routes/records.ts`](src/api-routes/records.ts).

- **Shared Contract Shape:** [`sourceRecord` / `newSourceRecord`](../../packages/contracts/src/model.ts)
- **Example Usage:** `/api/records/submit` - for Record submit (POST request).

## Standard Record Response Shape (`SourceRecord`)

All `GET` search endpoints below return a JSON array of non-draft records (`submission <> 'draft'`) ordered newest-first (`created_at desc`).

```json
{
  "id": "22222222-2222-4222-8222-222222222222",
  "siteId": "11111111-1111-4111-8111-111111111111",
  "contributorId": "33333333-3333-4333-8333-333333333333",
  "note": "Written from family letters",
  "text": "My grandfather worked at the depot.",
  "language": "en",
  "capturedAt": "1958-06-15T00:00:00.000Z",
  "submission": "submitted",
  "media": [],
  "choices": {
    "rightToShare": true,
    "studentAccess": true,
    "public": "yes",
    "location": "remove",
    "mentionsPeople": "not_sure"
  },
  "termsVersion": "provisional-0.2",
  "createdAt": "2026-12-02T14:00:00.000Z"
}
```

---

## Search Endpoints

### 1. Search Records Within a Geographic Region

`GET /records/region` _(or `GET /api/records/region`)_

Queries non-draft records whose attached site (`sites.id::text = records.site_id` or `sites.slug = records.site_id`) falls within either a **bounding box** or a **radius** using PostGIS `sites.location` (`geography(Point, 4326)`).

#### Option A: Bounding Box Query Parameters

| Parameter | Type     | Required | Description                                  |
| --------- | -------- | -------- | -------------------------------------------- |
| `west`    | `number` | Yes      | Western longitude boundary (`west < east`)   |
| `south`   | `number` | Yes      | Southern latitude boundary (`south < north`) |
| `east`    | `number` | Yes      | Eastern longitude boundary                   |
| `north`   | `number` | Yes      | Northern latitude boundary                   |

**SQL Check:** `sites.location && ST_MakeEnvelope($west, $south, $east, $north, 4326)::geography`

```bash
curl "http://localhost:3001/records/region?west=-116.3&south=43.5&east=-116.1&north=43.7"
```

#### Option B: Radius Query Parameters

| Parameter      | Type     | Required | Description                      |
| -------------- | -------- | -------- | -------------------------------- |
| `lng`          | `number` | Yes      | Center longitude (GeoJSON order) |
| `lat`          | `number` | Yes      | Center latitude                  |
| `radiusMeters` | `number` | Yes      | Search radius in meters (`> 0`)  |

**SQL Check:** `ST_DWithin(sites.location, ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography, $radiusMeters)`

```bash
curl "http://localhost:3001/records/region?lng=-116.20331&lat=43.61533&radiusMeters=2000"
```

#### Responses

- `200 OK`: `SourceRecord[]`
- `400 Bad Request`:
  - Missing both bounding box and radius parameters:
    `{ "error": "Provide either bounding box (west, south, east, north) or radius (lng, lat, radiusMeters)." }`
  - Invalid bounding box:
    `{ "error": "Bounding box requires finite numbers: west < east and south < north." }`
  - Invalid radius:
    `{ "error": "Radius search requires finite lng, lat, and positive radiusMeters." }`

---

### 2. Search Records by Contributor Display Name

`GET /records/by-contributor` _(or `GET /api/records/by-contributor`)_

Queries non-draft records authored by guest contributors matching the given display name (`guest_users.id::text = records.contributor_id` and `guest_users.display_name ilike '%' || $1 || '%'`).

#### Query Parameters

| Parameter     | Type     | Required | Description                                   |
| ------------- | -------- | -------- | --------------------------------------------- |
| `displayName` | `string` | Yes      | Case-insensitive partial or full display name |

```bash
curl "http://localhost:3001/records/by-contributor?displayName=Maite"
```

#### Responses

- `200 OK`: `SourceRecord[]`
- `400 Bad Request`:
  `{ "error": "Query parameter displayName is required." }`

---

### 3. Search Records by Creation or Capture Date

`GET /records/by-date` _(or `GET /api/records/by-date`)_

Queries non-draft records matching a single calendar day (UTC) or a timestamp range on `created_at`, `captured_at`, or either.

#### Query Parameters

| Parameter | Type                                  | Required    | Default    | Description                                           |
| --------- | ------------------------------------- | ----------- | ---------- | ----------------------------------------------------- |
| `date`    | `string` (`YYYY-MM-DD`)               | Conditional | —          | Matches `[dateT00:00:00.000Z, nextDayT00:00:00.000Z)` |
| `from`    | ISO date string                       | Conditional | —          | Range start (inclusive, requires `to`)                |
| `to`      | ISO date string                       | Conditional | —          | Range end (exclusive, requires `from`, `from <= to`)  |
| `field`   | `'created' \| 'captured' \| 'either'` | No          | `'either'` | Which timestamp column(s) to compare                  |

_(Provide either `date`, or both `from` and `to`.)_

```bash
# Single UTC day across created_at or captured_at
curl "http://localhost:3001/records/by-date?date=2026-12-02&field=either"

# Explicit date range on capture date
curl "http://localhost:3001/records/by-date?from=1950-01-01T00:00:00Z&to=1960-01-01T00:00:00Z&field=captured"
```

#### Responses

- `200 OK`: `SourceRecord[]`
- `400 Bad Request`:
  - Invalid `field`: `{ "error": "field must be one of: created, captured, either." }`
  - Malformed `date`: `{ "error": "date must be formatted as YYYY-MM-DD." }`
  - Invalid `from`/`to`: `{ "error": "from and to must be valid dates with from <= to." }`
  - Missing date params: `{ "error": "Provide either ?date=YYYY-MM-DD or ?from=...&to=..." }`

---

### 4. Search Records by Language

`GET /records/by-language` _(or `GET /api/records/by-language`)_

Queries non-draft records matching one of the supported contract `languageCode` values (`en`, `eu`, `es`, `fr`).

#### Query Parameters

| Parameter  | Type                           | Required | Description                                           |
| ---------- | ------------------------------ | -------- | ----------------------------------------------------- |
| `language` | `'en' \| 'eu' \| 'es' \| 'fr'` | Yes      | ISO 639-1 language code defined by `@sagas/contracts` |

```bash
curl "http://localhost:3001/records/by-language?language=eu"
```

#### Responses

- `200 OK`: `SourceRecord[]`
- `400 Bad Request`:
  `{ "error": "language must be one of: en, eu, es, fr." }`

---

## Written Record Submission Endpoint

### `POST /records/submit` _(or `POST /api/records/submit`)_

Validates the body against `newSourceRecord` from `@sagas/contracts`, inserts the row into `records`, and returns the stored `SourceRecord` with a Postgres-generated UUID `id`.

```bash
curl -X POST http://localhost:3001/records/submit \
  -H "content-type: application/json" \
  -d '{
    "siteId": "11111111-1111-4111-8111-111111111111",
    "contributorId": "33333333-3333-4333-8333-333333333333",
    "text": "My grandfather worked at the freight depot.",
    "note": "Written from family letters",
    "language": "en",
    "capturedAt": "1958-06-15T00:00:00.000Z",
    "submission": "submitted",
    "media": [],
    "choices": {
      "rightToShare": true,
      "studentAccess": true,
      "public": "yes",
      "location": "remove",
      "mentionsPeople": "not_sure"
    },
    "termsVersion": "provisional-0.2",
    "createdAt": "2026-12-02T14:00:00.000Z"
  }'
```

#### Responses

- `201 Created`: Stored `SourceRecord` JSON
- `400 Bad Request`: Zod validation failure (`{ "error": ... }`) or missing translation parent record (`{ "error": "The record being translated does not exist." }`)
