# People Directory — a tiny app with a small, shared memory

Welcome. This is a small people directory built with React, Fastify, esbuild,
and MSW. The app has no real external API dependency: MSW stands in and gives
the page some familiar-looking people to display.

The fun part lives in `caching-fetch-library/cachingFetch.ts`. It teaches the
app to remember fetched data, share that memory between components, and pass
the memory from the server to the browser.

## Two ways to see the same page

Start the app:

```sh
npm install
npm start
```

Then open [http://localhost:3000](http://localhost:3000).

- [/appWithoutSSRData](/appWithoutSSRData) loads people **after** the page
  reaches the browser.
- [/appWithSSRData](/appWithSSRData) loads people **before** the server creates
  the HTML.

Both pages should show the People Directory. The difference is where the first
fetch happens.

## A simple explanation

Imagine three React components asking, “Do you have the people yet?”

Before this library was implemented, every component was left empty-handed.
Now there is one URL-keyed cache:

1. **One component asks for data.** The cache creates a request.
2. **Other components ask for the same URL.** They join the same request instead
   of starting another one.
3. **The request finishes.** Every waiting component gets the result.
4. **A component appears later.** It reads the remembered result immediately.
5. **On the SSR route, the server remembers it first.** It puts the result in
   the HTML and the browser takes over without fetching again.

The hook exposes only three useful pieces:

- `isLoading`: the request is still working.
- `data`: the returned people, or `null` while there is no answer.
- `error`: a request problem, or `null` when everything is fine.

`wipeCache()` starts the server cache fresh. `serializeCache()` packages it for
the HTML, and `initializeCache()` unpacks it in the browser.

## Commands

```sh
npm install       # install dependencies
npm start         # build and start the app on port 3000
npm run build     # create the server and browser bundles
npm run typecheck # check TypeScript types without generating files
npm test          # run the type-check and build
```

For an explicit local build:

```sh
npm run build
node dist/server.js
```

## What is configured

- **Cross-platform build preparation:** `scripts/prepare-build.js` creates
  `dist/` and copies the MSW worker. It uses Node instead of shell commands such
  as `rm`, `mkdir`, and `cp`, so the build works on Windows, macOS, and Linux.
  The worker is copied from `mockServer/mockServiceWorker.js`, which matches
  the installed MSW package version.
- **Dependency locking:** `package-lock.json` keeps npm installs predictable.
- **Generated-file hygiene:** `.gitignore` keeps `node_modules/`, `dist/`,
  logs, coverage, local environment files, and editor junk out of Git.
- **Existing build tools:** esbuild remains the bundler; no extra framework or
  build stack was added.
- **Basic verification:** `npm test` runs strict TypeScript checking and a full
  production bundle build. It is a smoke test, not a browser test suite.

## How to verify the work

### Client-only route

1. Open `http://localhost:3000/appWithoutSSRData`.
2. Open browser developer tools and choose **Network**.
3. The directory should render.
4. The people API should appear once, not once for every component.

### Server-rendered route

1. Disable JavaScript in the browser.
2. Open `http://localhost:3000/appWithSSRData`.
3. The directory should still contain people. This proves the server did the
   initial rendering.
4. Re-enable JavaScript and open the route again.
5. The directory should remain visible and no people API request should be
   needed during hydration.

You can also run:

```sh
npm run typecheck
npm run build
```

## Known issues and next steps

- **Cache scope:** The server cache is in memory for the whole process. A
  production server should use a request-scoped cache so separate visitors
  cannot accidentally share state.
- **Safe HTML transfer:** The framework currently places serialized data inside
  a script tag. A production app should use careful script-context escaping or
  a safe JSON transfer element.
- **Dependency audit:** A previous `npm install` reported four audit findings:
  two moderate and two high. Run `npm audit` and upgrade affected packages
  before a real deployment.
- **Browser tests:** The current test script checks types and build output.
  It should grow into route tests that verify SSR, hydration, and network
  request counts in a real browser.
- **Request recovery:** Failed requests currently remain as errors in the cache.
  A future implementation could offer explicit retry or cache expiry.

### Additional Repository Improvements

Given the time constraint, I prioritized implementing the caching library, TypeScript validation, and build configuration. With additional time, I would introduce:

- **ESLint:** Enforce coding standards, detect potential bugs, and validate React Hook usage.
- **Prettier:** Maintain consistent code formatting across the repository.
- **Automated testing:** Introduce Vitest and React Testing Library to test caching behavior, request deduplication, error handling, and SSR cache initialization.