# Weather-Aware Truck Routing

Plan the **safest truck route** between two places. The app compares three truck routes and
scores each one using the **forecast weather the truck will actually meet at each point of the
trip** (at its ETA, not "weather right now"), the **load weight**, and **travel time**. Then it
recommends one route and explains why.

| | |
|---|---|
| **Live app** | https://weather-aware-truck-routing-two-eosin.vercel.app |
| **API health check** | https://truck-routing-api-akdn.onrender.com/api/health/ |
| **Walkthrough video (Loom)** | https://www.loom.com/share/YOUR-VIDEO-ID |

> **First load can be slow.** The API runs on Render's free plan, which sleeps after 15 idle
> minutes. A scheduled GitHub Action ([`keep-warm.yml`](.github/workflows/keep-warm.yml)) pings
> it every 10 minutes to keep it awake. If it was asleep anyway, the first request can take up
> to a minute; the app shows a "Waking up the API server" banner while it waits.

**Try it in 10 seconds:** open the live app, click **Open the planner**, then click one of the
demo trips on the welcome card (for example **Chicago → Denver**), and the plan loads straight
away. The planner also has its own link: `/#/plan`.

---

## Contents

1. [The problem](#the-problem)
2. [Screenshots](#screenshots)
3. [Features](#features)
4. [How risk is scored](#how-risk-is-scored)
5. [How routes are ranked](#how-routes-are-ranked)
6. [Assumptions and interpretations](#assumptions-and-interpretations)
7. [Architecture](#architecture)
8. [Repository layout](#repository-layout)
9. [Run it locally](#run-it-locally)
10. [Tests and checks](#tests-and-checks)
11. [API reference](#api-reference)
12. [Deploy](#deploy)
13. [Troubleshooting](#troubleshooting)
14. [Limitations and next steps](#limitations-and-next-steps)
15. [Data sources and credits](#data-sources-and-credits)

---

## The problem

A truck that leaves Chicago at 2 PM does not meet Chicago's 2 PM weather all the way to Denver.
It reaches western Nebraska many hours later, and that is the forecast that matters there. A
heavy load also changes what is safe: wind that is only "High" for an empty trailer can be
"No Travel" for a loaded one.

This app answers one question for a driver or dispatcher: **"Which route should this truck take,
for this load, if it leaves at this time?"**

How a plan is built, step by step:

1. You enter an **origin**, **destination**, **departure date/time**, **load weight (lb)** and a
   **checkpoint interval** (every 10, 25 or 50 miles).
2. The API asks **TomTom** for up to **3 distinct truck routes** (truck travel mode, commercial
   vehicle, gross vehicle weight, live traffic).
3. Each route gets a **weather checkpoint** at the origin, every 10 / 25 / 50 miles, and at the
   destination.
4. Each checkpoint gets an **ETA**, built from TomTom's own travel times along the route, so slow
   city stretches and fast interstate stretches are timed correctly.
5. The **hourly forecast for that place at that ETA** comes from **Open-Meteo**, and is classified
   with the risk table and the load rules.
6. The routes are **ranked** and the best one is **recommended**, with a plain-English reason
   such as *"Beats Route B on Severe miles: 0 mi vs 42 mi"*.

---

## Screenshots

| Planned trip (light) | Planned trip (dark) |
|---|---|
| ![Planned trip, light theme](docs/screenshots/plan-light.png) | ![Planned trip, dark theme](docs/screenshots/plan-dark.png) |

| Welcome card with demo trips | Departure advisor |
|---|---|
| ![Welcome screen](docs/screenshots/welcome.png) | ![Best time to leave tab](docs/screenshots/departure-advisor.png) |

---

## Features

### Core (as required)

- **Map-first layout.** One planner bar across the top holds every input: From, To (with
  address autocomplete and a swap button), Departure, Load, "Weather every 10 / 25 / 50 mi",
  the HOS rest-stop switch, and **Plan route**.
- **Welcome card with demo trips** (Chicago → Denver, Seattle → Salt Lake City,
  Dallas → Atlanta), so a reviewer can try the app with one click.
- **Three truck routes on the map.** The selected route is drawn **coloured by risk along its
  length** (each checkpoint's stretch of road in its risk colour). The other routes are grey,
  with their travel time on a label. Click a route or its label to select it.
- **Risk-coloured checkpoints.** Click one to see its mile, ETA, wind, gusts, rain, snow,
  temperature and the reasons for its risk level.
- **Results panel** on the right:
  - **Recommendation hero:** the recommended route, its time, distance and arrival, its No
    Travel / Severe / High miles, the reasons it won, and a warning when even the best route
    has Severe or No Travel miles.
  - **Route comparison:** all routes with time, distance, difference from the fastest route,
    miles at High or worse, the worst level, and a risk-mix bar.
  - **Checkpoints table** for the selected route: mile, ETA, wind, rain, snow, risk. Hovering a
    row highlights that checkpoint on the map.
  - **How routes are ranked:** the ranking rules, shown in the app.
- **Timeline dock** at the bottom:
  - **0-48 h weather heatmap** over the trip corridor, with a **time slider** and a **play
    button**. Switch the layer between **Risk** (load-adjusted), **Wind**, **Rain** and
    **Snow**, or hide it.
  - A **truck marker** shows where the truck is on the selected route at the slider's hour.
  - **Trip risk profile:** a chart of risk by mile along the selected route, with the clock time
    at each mile. Hovering it highlights the checkpoint on the map.
- **Light and dark themes** (follows the system setting, with a toggle; the map style switches
  too).
- **Clear validation and errors.** Fields are checked in the browser and again by the API, and
  errors appear next to the field they belong to.

### Bonus features

- **Departure advisor ("Best time to leave" tab).** Re-scores every route for departures
  0 to 24 hours later, in 2-hour steps, using the forecasts already downloaded (no extra API
  calls). It tells the driver whether leaving later is safer, for example *"Leaving 6 h later on
  Route A cuts Severe miles from 42 to 0 and High miles from 80 to 12."*
- **Hours-of-service rest stops (opt-in "HOS" switch).** Adds a simplified US FMCSA schedule to
  the ETAs: a 30-minute break after 8 hours of driving, and a 10-hour off-duty reset after
  11 hours of driving. On long trips this moves the ETAs, so the weather is checked when a real
  truck would actually be there. Off by default.

---

## How risk is scored

### Weather bands (from the assessment)

| Condition | Low | Moderate | High | Severe | No Travel |
|---|---|---|---|---|---|
| Wind (mph) | < 25 | 25-34 | 35-44 | 45-54 | >= 55 |
| Rain (in/hr) | < 0.10 | 0.10-0.25 | 0.25-0.50 | 0.50-1.00 | > 1.00 |
| Snow (in/hr) | < 0.5 | 0.5-1.0 | 1.0-2.0 | 2.0-3.0 | > 3.0 |

### Load rules (from the assessment)

| Wind | Load | Result |
|---|---|---|
| >= 55 mph | any | No Travel |
| 45-54 mph | > 30,000 lb | No Travel |
| 35-44 mph | > 40,000 lb | Severe (never lowers a worse level) |

### One checkpoint, step by step

1. Classify wind, rain and snow separately with the bands above.
2. The checkpoint level is the **worst** of the three.
3. Apply the load rules, which can only raise the level.
4. Record the **reasons** (for example *"Wind 47 mph (Severe)"* and
   *"Load 38,000 lb > 30,000 lb in 45-54 mph wind (No Travel)"*). They appear in the map popup
   and the checkpoints table.

Code: [`backend/planner/domain/risk.py`](backend/planner/domain/risk.py). Every band edge and
load rule is tested in [`backend/tests/test_risk.py`](backend/tests/test_risk.py).

---

## How routes are ranked

Each checkpoint stands for a stretch of road (halfway to the previous checkpoint, to halfway to
the next one), so every route mile belongs to exactly one risk level. Routes are then sorted by:

| Order | Criterion | Note |
|---|---|---|
| 1 | Fewest **No Travel** miles | Added before the assessment's list; see assumptions |
| 2 | Fewest **Severe** miles | |
| 3 | Fewest **High** miles | |
| 4 | Lowest **average risk** | Mile-weighted: Low 0, Moderate 1, High 2, Severe 3, No Travel 4 |
| 5 | Shortest **travel time** | Only decides when weather risk is tied |

The top route is recommended. For each other route the API names the **first criterion that
separated them**, with both values, so the reason is always concrete. Differences under
0.05 miles count as a tie (floating-point noise).

Code: [`backend/planner/domain/ranking.py`](backend/planner/domain/ranking.py), tested in
[`backend/tests/test_ranking.py`](backend/tests/test_ranking.py).

---

## Assumptions and interpretations

| Topic | What the app does | Why |
|---|---|---|
| Band edges | A band includes its lower bound and excludes its upper bound, so 35.0 mph is High and 34.9 mph is Moderate. | Makes the table unambiguous. |
| "> 1.00" rain, "> 3.0" snow | Exactly 1.00 in/hr rain and 3.0 in/hr snow stay **Severe**. | The table says "greater than" for No Travel. |
| No Travel in ranking | Fewest No Travel miles is checked **before** the four listed criteria. | A No Travel stretch is worse than any Severe stretch. |
| Checkpoint interval | 10, 25 or 50 miles, chosen by the user. Default 25. | The assessment lists all three. |
| Miles per checkpoint | Each checkpoint covers the road halfway to its neighbours, so checkpoint miles add up exactly to the route length. | Turns checkpoints into "Severe miles", "High miles", and so on. |
| Wind | Sustained 10 m wind speed is classified. Gusts are shown for context only. | The table gives one wind value. |
| Rain and snow | Rain = rain + showers; snow = snowfall. Both are Open-Meteo hourly totals, which equal in/hr. | Matches the table's units. |
| Which forecast hour | Wind uses the hour nearest the ETA. Rain and snow use the hour the truck is in. | Wind is instantaneous; precipitation is a sum over the hour. |
| Weight sent to TomTom | Load + 33,000 lb (typical empty tractor and 53 ft trailer), converted to kg. | TomTom needs the gross vehicle weight; the user enters the load only. |
| Risk rules use | The load the user entered (not the gross weight). | The load rules are written in terms of load. |
| Heatmap slider | Hour 0 = the departure hour (rounded down to the hour), up to +48 h. The Risk layer is load-adjusted. | "0-48 hours" read as from departure. |
| Heatmap area | A grid of up to 140 cells within about 40 miles (0.6°) of all routes. | Covers the corridor and stays inside Open-Meteo's free limits. |
| Fewer than 3 routes | If TomTom returns fewer than 3 distinct routes, the API also tries "eco" and "shortest" routing. If routes are still the same road, it shows fewer and says why. | Some city pairs have only one sensible truck road. |
| Input limits | Places are searched in the US and Canada. Departure: from 1 hour ago up to 7 days ahead (a slightly past time is treated as "now"). Load: 0 to 80,000 lb. Origin and destination at most 2,500 miles apart in a straight line. | Forecast range and continental trips. |
| Missing weather | If a forecast is missing for a checkpoint, its miles are excluded from risk and a notice says how many. | Never guess risk. |

---

## Architecture

![System architecture: browser, Django API on Render, and external services](docs/architecture.svg)

**What happens on `POST /api/plan/`**

```text
validate input
  -> TomTom: up to 3 truck routes (+ eco/shortest fallback)
  -> checkpoints every N miles, ETA for each (optional HOS stops)
  -> snap checkpoints + heatmap grid to 0.1° weather cells, de-duplicate
  -> Open-Meteo: hourly forecasts for all cells (batched, parallel, cached)
  -> risk per checkpoint -> route summaries -> ranking + reasons
  -> heatmap (cells x 49 hours) + departure advisor (13 departure times)
  -> one JSON response
```

**Design choices**

- **The domain logic is pure Python** (`planner/domain/`): no HTTP, no Django. It is easy to read
  and fully unit-tested. HTTP clients live in `planner/services/` and are tested with mocked
  responses.
- **The TomTom key never reaches the browser.** Address search goes through the API, which
  caches results for 24 hours and rate-limits requests.
- **Few weather calls.** Open-Meteo's free tier counts every location as one call (600 a
  minute, 5,000 an hour). Checkpoints are snapped to a 0.1° grid (about 7 miles) and
  de-duplicated across the 3 routes, and heatmap squares that a route crosses reuse that
  route's forecast. Locations go 100 per request, up to 4 requests in parallel. Forecasts are
  fresh for 1 hour. The departure advisor reuses the same forecasts.
- **A backup weather source.** The free quota is per outgoing IP, and free hosts share IPs, so
  it can run out for the day. On a minute-limit 429 the client retries twice (2 s, 5 s). Points
  Open-Meteo still refuses come from [MET Norway](https://api.met.no) (keyless, global), mapped
  onto the same hourly series; after a final 429, Open-Meteo is skipped for 1 to 10 minutes. If
  both fail, a forecast up to 6 hours old is used. The plan's notices say when either happens,
  and `meta.providers.weather` names the sources used.
- **Smooth map.** The heatmap is one GeoJSON source with a value for every hour. Moving the
  slider only changes the layer's paint expression, so no data is re-uploaded. Checkpoints are a
  GPU circle layer, not DOM markers. Route geometry is simplified (about 50 m) and responses are
  gzip-compressed.
- **One error shape.** Every error is `{"error": {"code", "message", "fields"?}}`, so the
  frontend can show field errors next to the right input.

**How the code is organised**

- **Small units with one job.** Large views are split into a composing component plus focused
  parts (map layers, markers, popup; chart axis, bars, cursor) and hooks for state
  (`useTripPlanner`, `usePlanView`, `usePlayback`). Pure helpers sit next to them with their own
  tests.
- **Frontend grouped by feature.** `features/planner`, `features/map`, `features/timeline` and
  `features/results` each own their components, hooks and helpers. Shared pieces live in
  `components/`, `hooks/` and `lib/`. Imports use the `@/` alias across folders and `./` within
  one.
- **Backend split by responsibility.** `services/planning/` holds the plan builder in small
  modules (timing, evaluation, payloads, heatmap, departure advisor) behind one `build_plan()`.
  The serializer returns a ready `PlanInput`, so views only handle HTTP.
- **Refactors are proven safe.** `tests/test_plan_snapshot.py` pins the full `/api/plan/` JSON for
  a fixed trip, so a refactor that changes any value fails CI.
- **Performance where it counts.** The heatmap and departure advisor use a level-only risk check
  and read forecasts in one pass per cell, which cuts plan build time by about a quarter.

---

## Repository layout

```text
.
├── .github/workflows/ci.yml        # CI: backend + frontend checks on every push and PR
├── render.yaml                     # Render Blueprint for the API
├── .python-version                 # 3.13
├── backend/
│   ├── manage.py
│   ├── requirements.txt            # runtime dependencies
│   ├── requirements-dev.txt        # + pytest, pytest-django, respx, ruff
│   ├── pyproject.toml              # pytest and ruff settings
│   ├── .env.example
│   ├── config/
│   │   ├── settings.py             # all deploy settings come from environment variables
│   │   ├── test_settings.py        # safe defaults for pytest (no real keys needed)
│   │   ├── urls.py                 # mounts the API under /api/
│   │   └── wsgi.py
│   ├── planner/
│   │   ├── domain/
│   │   │   ├── risk.py             # risk bands + load rules
│   │   │   ├── geo.py              # distances, checkpoint sampling, grid snapping
│   │   │   ├── eta.py              # ETA from TomTom travel times + HOS rest stops
│   │   │   ├── ranking.py          # route summaries, ranking, explanations
│   │   │   └── heatmap.py          # corridor grid for the heatmap
│   │   ├── services/
│   │   │   ├── planning/           # builds one complete plan
│   │   │   │   ├── orchestrator.py #   build_plan(): routes -> weather -> risk -> ranking
│   │   │   │   ├── inputs.py       #   PlanInput + gross weight
│   │   │   │   ├── timing.py       #   checkpoints and ETAs per route
│   │   │   │   ├── evaluation.py   #   risk along a route for one departure time
│   │   │   │   ├── payloads.py     #   route, recommendation and notice JSON
│   │   │   │   ├── heatmap.py      #   0-48 h heatmap cells
│   │   │   │   └── advisor.py      #   departure advisor (next 24 h)
│   │   │   ├── tomtom.py           # truck routing + geocoding client
│   │   │   ├── weather.py          # Open-Meteo client (batching, caching, fallbacks)
│   │   │   ├── metno.py            # MET Norway backup weather source
│   │   │   └── clients.py          # builds clients from settings
│   │   ├── serializers.py          # request validation -> PlanInput
│   │   ├── views.py                # health, geocode, plan endpoints
│   │   ├── urls.py
│   │   └── exceptions.py           # API errors + consistent JSON error handler
│   └── tests/                      # test_risk, test_geo_eta, test_ranking, test_heatmap,
│                                   # test_tomtom, test_weather, test_api, test_plan_snapshot
│                                   # (+ snapshots/, fakes, conftest)
└── frontend/
    ├── index.html
    ├── vite.config.ts              # @ alias, /api dev proxy, test config
    ├── .env.example
    ├── components.json             # shadcn/ui config
    └── src/
        ├── main.tsx
        ├── index.css               # Tailwind, shadcn tokens, fonts, map styles
        ├── app/                    # App layout, AppHeader, ErrorBanner,
        │                           # useTripPlanner (form + request), usePlanView (view state)
        ├── api/                    # types.ts, client.ts (fetch + errors), errors.ts
        ├── components/             # shared: RiskBadge, ThemeToggle, ServerStatus,
        │   └── ui/                 # LoadingOverlay; ui/ = shadcn/ui components
        ├── features/
        │   ├── planner/            # PlannerBar, PlaceInput (autocomplete), EmptyState,
        │   │                       # demoTrips, trip (validation)
        │   ├── map/                # MapView, layers/, markers/, CheckpointPopup,
        │   │                       # geojson, mapStyle, useFitRoutes
        │   ├── timeline/           # TimelineDock, usePlayback, HeatmapControls,
        │   │                       # ForecastSlider, RiskLegend, trip-profile/ (SVG chart)
        │   └── results/            # ResultsPanel, RecommendationHero, RouteCompare,
        │                           # RiskMixBar, CheckpointTable, DepartureAdvisor
        ├── hooks/                  # useTheme, useDebouncedValue, useElementWidth
        └── lib/                    # format, heatmap, position, risk, time, utils
                                    # (*.test.ts next to the code they test)
```

---

## Run it locally

### Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Python | 3.13 (3.12+ works) | CI uses 3.13 |
| Node.js | 22 | CI uses 22 |
| Yarn | 1.x (classic) | `npm install -g yarn` |
| TomTom API key | free | [developer.tomtom.com](https://developer.tomtom.com) → Dashboard → Keys. Routing and Search (geocoding) must be enabled for the key. |

Open-Meteo and OpenFreeMap need **no key**.

### 1. Clone

```bash
git clone https://github.com/YOUR-USERNAME/YOUR-REPO.git
cd YOUR-REPO
```

### 2. Start the API (terminal 1)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cp .env.example .env               # Windows: copy .env.example .env
```

Edit `backend/.env` and paste your TomTom key:

```dotenv
DJANGO_DEBUG=true
DJANGO_SECRET_KEY=change-me-to-a-long-random-string
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:5173

# https://developer.tomtom.com -> Dashboard -> Keys (Routing + Geocoding enabled)
TOMTOM_API_KEY=your-tomtom-api-key

# Optional tuning
WEATHER_CACHE_SECONDS=3600
PLAN_RATE_LIMIT=20/min
GEOCODE_RATE_LIMIT=120/min
```

Run it. There are no models and no database, so there is nothing to migrate.

```bash
python manage.py runserver
```

Check it works:

```bash
curl http://127.0.0.1:8000/api/health/
# {"status":"ok"}

curl "http://127.0.0.1:8000/api/geocode/?q=Chicago"
# {"results":[{"label":"Chicago, IL","lat":41.8...,"lon":-87.6...}, ...]}
```

### 3. Start the web app (terminal 2)

```bash
cd frontend
yarn install
yarn dev
```

Open **http://localhost:5173**. In development, Vite forwards every `/api/...` request to
Django on `http://127.0.0.1:8000`, so you do not need a frontend `.env` and there are no CORS
issues.

Optional `frontend/.env.local` (copy from `frontend/.env.example`):

```dotenv
# Production only: the deployed Django API origin, without a trailing slash.
# Leave empty in development (Vite proxies /api to http://127.0.0.1:8000).
VITE_API_BASE_URL=
# Optional: any MapLibre style URL. Defaults to OpenFreeMap Positron (free, no key).
VITE_MAP_STYLE_URL=
```

### Environment variables

**Backend** (`backend/.env` locally, Render dashboard in production)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `TOMTOM_API_KEY` | **yes** | empty | TomTom routing and geocoding. Without it, plan and geocode return `503 not_configured`. |
| `DJANGO_SECRET_KEY` | yes when `DJANGO_DEBUG=false` | dev-only key in debug | Django secret. The app refuses to start in production without it. |
| `DJANGO_DEBUG` | no | `false` | `true` for local development only. |
| `DJANGO_ALLOWED_HOSTS` | no | `localhost,127.0.0.1` | Comma-separated host names. Render uses `.onrender.com`. |
| `CORS_ALLOWED_ORIGINS` | in production | `http://localhost:5173` | Comma-separated origins allowed to call the API (your Vercel URL). |
| `WEATHER_CACHE_SECONDS` | no | `3600` | How long a forecast counts as fresh. Older copies are kept 6 h as a fallback when Open-Meteo is rate limited. |
| `PLAN_RATE_LIMIT` | no | `20/min` | Plan requests per client IP. |
| `GEOCODE_RATE_LIMIT` | no | `120/min` | Address searches per client IP. |
| `HTTP_TIMEOUT_SECONDS` | no | `20` | Timeout for TomTom and Open-Meteo calls. |
| `LOG_LEVEL` | no | `INFO` | Python log level. |
| `WEATHER_PROVIDER` | no | `auto` | `auto`: Open-Meteo with MET Norway as backup. `open-meteo`: no backup. `met-norway`: skip Open-Meteo (to check the backup). |
| `MET_NORWAY_USER_AGENT` | no | `weather-aware-truck-routing/1.0` | MET Norway asks for an app name plus a contact link or email in the User-Agent. |
| `TOMTOM_BASE_URL`, `OPEN_METEO_BASE_URL`, `MET_NORWAY_BASE_URL` | no | public APIs | Override provider URLs (useful for testing). |

**Frontend** (Vercel project settings in production)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | in production | empty (uses the dev proxy) | API origin, e.g. `https://YOUR-API.onrender.com`, no trailing slash. |
| `VITE_MAP_STYLE_URL` | no | OpenFreeMap Positron (light) / Dark | Use a different MapLibre style for both themes. |

---

## Tests and checks

**Backend** (in `backend/`, virtual environment active):

```bash
pytest                  # all backend tests
ruff check .            # lint
ruff format --check .   # formatting
python manage.py check  # Django system check
```

Tests run without a `.env` or a real API key (`config/test_settings.py`), and all HTTP calls are
mocked with `respx`. They cover every risk band edge and load rule, ranking order and
explanations, checkpoint sampling, ETA interpolation, HOS timing, the corridor grid, the
TomTom and Open-Meteo clients (including fallbacks and error handling), request validation, a
full end-to-end plan, and a snapshot of the complete plan JSON.

After an intended change to the plan response, refresh the snapshot with
`UPDATE_SNAPSHOTS=1 pytest tests/test_plan_snapshot.py` and review its diff.

**Frontend** (in `frontend/`):

```bash
yarn lint        # ESLint
yarn typecheck   # TypeScript (tsc -b)
yarn test        # Vitest unit tests
yarn build       # production build into dist/
```

Unit tests cover formatting, trip validation, API error mapping, heatmap data, map GeoJSON,
chart scales, time helpers and truck position along the route.

**CI.** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push to `main` and
on every pull request:

- **backend** (Python 3.13): `pip install -r requirements-dev.txt`, `ruff check .`,
  `ruff format --check .`, `pytest`
- **frontend** (Node 22): `yarn install --frozen-lockfile`, then lint, tests and build

---

## API reference

Base URL: `http://127.0.0.1:8000` locally, `https://YOUR-API.onrender.com` in production.
All responses are JSON. No authentication.

| Method | Path | Purpose | Rate limit |
|---|---|---|---|
| `GET` | `/api/health/` | Liveness check (no key needed) | none |
| `GET` | `/api/geocode/?q=<text>` | Address autocomplete (US and Canada) | `GEOCODE_RATE_LIMIT` |
| `POST` | `/api/plan/` | Plan, score and rank routes | `PLAN_RATE_LIMIT` |

### `GET /api/health/`

```json
{ "status": "ok" }
```

### `GET /api/geocode/?q=denver`

Queries shorter than 3 characters return an empty list without calling TomTom. Results are
cached for 24 hours.

```json
{
  "results": [
    { "label": "Denver, CO", "lat": 39.74001, "lon": -104.99202 }
  ]
}
```

### `POST /api/plan/`

**Request**

```json
{
  "origin": { "label": "Chicago, IL", "lat": 41.8781, "lon": -87.6298 },
  "destination": { "label": "Denver, CO", "lat": 39.7392, "lon": -104.9903 },
  "departure_at": "2026-12-08T14:00:00Z",
  "load_weight_lb": 38000,
  "interval_miles": 25,
  "hos_enabled": false
}
```

| Field | Type | Rules |
|---|---|---|
| `origin`, `destination` | `{label?, lat, lon}` | Valid coordinates; at least 1 mile and at most 2,500 miles apart (straight line) |
| `departure_at` | ISO 8601 date-time | From 1 hour ago up to 7 days ahead; a past time is treated as now |
| `load_weight_lb` | integer | 0 to 80,000 |
| `interval_miles` | integer | `10`, `25` or `50` (default `25`) |
| `hos_enabled` | boolean | Default `false` |

**Response** (trimmed; one route, one checkpoint and one heatmap cell shown)

```json
{
  "routes": [
    {
      "id": "A",
      "label": "Route A",
      "strategy": "fastest",
      "geometry": [[-87.6298, 41.8781], [-88.1, 41.75], "..."],
      "distance_miles": 1006.2,
      "driving_time_s": 50040,
      "trip_time_s": 50040,
      "traffic_delay_s": 0,
      "departure_at": "2026-12-08T14:00:00+00:00",
      "arrival_at": "2026-12-09T03:54:00+00:00",
      "summary": {
        "no_travel_miles": 0.0,
        "severe_miles": 0.0,
        "high_miles": 37.5,
        "moderate_miles": 120.0,
        "low_miles": 848.7,
        "unknown_miles": 0.0,
        "avg_risk": 0.19,
        "max_level": 2
      },
      "checkpoints": [
        {
          "index": 1,
          "mile": 25.0,
          "lat": 41.79012,
          "lon": -88.10233,
          "eta": "2026-12-08T14:31:00+00:00",
          "miles_covered": 25.0,
          "level": 1,
          "reasons": ["Wind 28 mph (Moderate)"],
          "weather": {
            "wind_mph": 28.4,
            "gust_mph": 41.0,
            "rain_in_hr": 0.0,
            "snow_in_hr": 0.0,
            "temp_f": 31,
            "weather_code": 3
          }
        }
      ],
      "rank": 1,
      "recommended": true
    }
  ],
  "recommendation": {
    "route_id": "A",
    "headline": "Route A is the safest choice",
    "reasons": [
      "Beats Route B on High miles: 38 mi vs 112 mi",
      "Beats Route C on travel time: 13h 54m vs 19h 22m (weather risk is tied)"
    ],
    "warnings": [],
    "criteria": [
      "Fewest No Travel miles",
      "Fewest Severe miles",
      "Fewest High miles",
      "Lowest average risk",
      "Shortest travel time"
    ]
  },
  "heatmap": {
    "start": "2026-12-08T14:00:00+00:00",
    "hours": 48,
    "cell_deg": 0.3,
    "cells": [
      {
        "lat": 41.7,
        "lon": -88.2,
        "level": [1, 1, 0, "... 49 values, hour 0 to 48"],
        "wind": [28.4, 26.0, 19.8, "..."],
        "rain": [0.0, 0.0, 0.01, "..."],
        "snow": [0.0, 0.0, 0.0, "..."]
      }
    ]
  },
  "departure_advisor": {
    "options": [
      {
        "offset_hours": 0,
        "departure_at": "2026-12-08T14:00:00+00:00",
        "route_id": "A",
        "no_travel_miles": 0.0,
        "severe_miles": 0.0,
        "high_miles": 37.5,
        "avg_risk": 0.19,
        "max_level": 2
      }
    ],
    "best_offset_hours": 0,
    "message": "Leaving now is already the lowest-risk departure in the next 24 hours."
  },
  "notices": [],
  "meta": {
    "departure_at": "2026-12-08T14:00:00+00:00",
    "load_weight_lb": 38000,
    "interval_miles": 25,
    "hos_enabled": false,
    "gross_weight_lb_sent_to_router": 71000,
    "providers": { "routing": "TomTom", "weather": "Open-Meteo" },
    "generated_at": "2026-12-08T13:58:12.512000+00:00"
  }
}
```

Field notes:

- **Risk levels are integers:** `0` Low, `1` Moderate, `2` High, `3` Severe, `4` No Travel,
  `null` = weather unavailable.
- `geometry` is `[lon, lat]` pairs (GeoJSON order). Checkpoints use `lat` / `lon` fields.
- `strategy` is `fastest` for TomTom's main route, `alternative` for its alternatives, or
  `eco` / `shortest` for fallback routes.
- `driving_time_s` is TomTom's travel time (with traffic). `trip_time_s` adds HOS stops when
  `hos_enabled` is true; otherwise the two are equal.
- `heatmap.cells[].level|wind|rain|snow` each hold 49 hourly values (hour 0 to 48 from
  `heatmap.start`).
- `departure_advisor.options` has 13 entries (leave 0, 2, 4 ... 24 hours later); each shows the
  best route for that departure.
- `notices` explains things like "only 2 distinct routes exist" or "weather was unavailable
  for N miles".

### Errors

Every error has the same shape:

```json
{
  "error": {
    "code": "invalid_request",
    "message": "Please check the highlighted fields.",
    "fields": { "load_weight_lb": ["Ensure this value is less than or equal to 80000."] }
  }
}
```

| HTTP | `code` | When |
|---|---|---|
| 400 | `invalid_request` | Validation failed; `fields` says which inputs |
| 422 | `no_route` | TomTom found no truck route between the points |
| 429 | `throttled` | Rate limit reached |
| 502 | `upstream_error` | TomTom or Open-Meteo failed, rejected the key, or hit its rate limit |
| 503 | `not_configured` | `TOMTOM_API_KEY` is not set on the server |
| 500 | `internal_error` | Unexpected error (logged on the server) |

---

## Deploy

The API goes to **Render** and the web app to **Vercel**, both on free plans. Deploy the API
first, because the web app needs its URL.

### 1. API on Render

1. Push the repo to GitHub.
2. In Render: **New → Blueprint**, connect the repo. Render reads
   [`render.yaml`](render.yaml) at the repo root and creates the web service
   `truck-routing-api` with:
   - root directory `backend`
   - build `pip install -r requirements.txt`
   - start `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 90`
   - health check `/api/health/`
   - `PYTHON_VERSION=3.13.5`, `DJANGO_DEBUG=false`, a generated `DJANGO_SECRET_KEY`,
     `DJANGO_ALLOWED_HOSTS=.onrender.com`
3. Render asks for the two secret values:
   - `TOMTOM_API_KEY`: your key
   - `CORS_ALLOWED_ORIGINS`: your Vercel URL. If you do not have it yet, enter
     `http://localhost:5173` for now and update it after step 2.
4. When the deploy is live, open `https://YOUR-API.onrender.com/api/health/` and expect
   `{"status":"ok"}`.

### 2. Web app on Vercel

1. In Vercel: **Add New → Project**, import the same repo.
2. Set **Root Directory** to `frontend`. Framework preset: **Vite** (detected). Vercel uses
   Yarn because of `yarn.lock`; build command `yarn build`, output directory `dist`.
3. Add the environment variable
   `VITE_API_BASE_URL=https://YOUR-API.onrender.com` (no trailing slash).
4. Deploy, and copy the production URL, e.g. `https://YOUR-APP.vercel.app`.

### 3. Connect them

1. In Render → the service → **Environment**, set
   `CORS_ALLOWED_ORIGINS=https://YOUR-APP.vercel.app` (exact origin, no trailing slash; separate
   several with commas). Save; Render redeploys.
2. Open the Vercel URL and plan a demo trip.
3. Replace the `YOUR-...` links at the top of this README.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| First plan takes up to a minute, or a "Waking up the API server" banner shows | Render's free plan sleeps after 15 idle minutes (cold start) | Wait; later requests are fast. Opening `/api/health/` before a demo wakes it up. |
| Browser console: *blocked by CORS policy* | `CORS_ALLOWED_ORIGINS` on Render does not match the web app's origin exactly | Set it to `https://YOUR-APP.vercel.app`: scheme included, no trailing slash, no path. Vercel preview URLs are different origins; add them too if you use them. |
| Web app calls `https://YOUR-APP.vercel.app/api/...` and gets 404 | `VITE_API_BASE_URL` was not set when the app was built | Set it in Vercel and **redeploy**. Vite bakes `VITE_*` values in at build time. |
| "The server is missing its routing API key." (`503 not_configured`) | `TOMTOM_API_KEY` is empty | Locally: put it in `backend/.env` and restart `runserver`. On Render: add it under Environment. |
| "The routing provider rejected the server's API key." (`502`) | Key is wrong, or Routing / Search is not enabled for it | Check the key in the TomTom dashboard. |
| Address search shows nothing | Query under 3 characters, the key is missing, or the place is outside the US and Canada | Type more, check the key, pick a US or Canadian place. |
| "No truck route was found" (`422`) | No legal truck road between the points (for example, across water) | Pick other places. |
| "The free weather service(s) are busy right now" (`502`) | Open-Meteo's free limit, and MET Norway also failed, with no older forecast to fall back on | Wait a minute and retry; forecasts are cached for 1 hour after that. |
| Notice: "Weather for N of M forecast points comes from MET Norway" | Open-Meteo refused (often its daily limit on a shared host IP) | Nothing to do; results use the backup source. |
| `ImproperlyConfigured: DJANGO_SECRET_KEY must be set` | `DJANGO_DEBUG` is false and no secret key | Locally set `DJANGO_DEBUG=true` in `backend/.env`; in production set `DJANGO_SECRET_KEY`. |
| `yarn dev` works but plans fail with "Cannot reach the server" | Django is not running on port 8000 | Start `python manage.py runserver` in `backend/`. |
| Slider, switch, tabs or toggles look unstyled | `src/index.css` is missing the shadcn variants | Make sure `src/index.css` has `@import 'shadcn/tailwind.css';`. |
| `yarn install --frozen-lockfile` fails in CI | `yarn.lock` is out of date | Run `yarn install` locally and commit `yarn.lock`. |

---

## Limitations and next steps

**Limitations**

- Forecasts are model output, not observations, and hourly resolution can miss short bursts.
  Forecast skill also drops with lead time, so departures are limited to 7 days ahead.
- Wind direction (crosswind vs headwind), road surface, ice, visibility and road closures are
  not modelled.
- HOS rules are simplified: no 14-hour on-duty window, no weekly limits, no split sleeper berth,
  and rest stops are placed by driving time, not at real truck stops.
- The 33,000 lb tare is a typical value, not the actual truck's.
- Caches are in memory, per process, and are lost when the free API host sleeps.
- Place search covers the US and Canada only.

**Next steps**

- Crosswind-aware risk using wind direction against the road bearing.
- Shared cache (Redis) so forecasts survive restarts and are shared across workers.
- Live re-planning while driving, using the truck's GPS position.
- Saved trips and shareable plan links.
- Road-condition and closure data (state DOT feeds).

---

## Data sources and credits

- **Routing and geocoding:** © [TomTom](https://developer.tomtom.com) (Routing API, truck mode;
  Search API, geocoding).
- **Weather:** [Weather data by Open-Meteo.com](https://open-meteo.com/) (hourly forecast API),
  licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Backup source:
  [MET Norway](https://api.met.no) Locationforecast, licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Map tiles:** © [OpenFreeMap](https://openfreemap.org), ©
  [OpenMapTiles](https://openmaptiles.org), data ©
  [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- **UI:** [shadcn/ui](https://ui.shadcn.com) on Radix, [Tailwind CSS](https://tailwindcss.com),
  [MapLibre GL JS](https://maplibre.org), [lucide](https://lucide.dev) icons, Inter font.
