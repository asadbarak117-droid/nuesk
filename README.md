# Nusuk Group Manager

Full-page React/Vite dashboard for a Manifest V3 Chrome extension. The toolbar action opens the dashboard in a browser tab and records the tab from which it was launched so the page can request data from the right Nusuk tab.

## Run the frontend preview

```sh
npm install
npm run dev
```

The Vite preview has no Chrome extension APIs and uses labeled demo data.

## Build and load the extension

```sh
npm run build
```

Open `chrome://extensions`, enable **Developer mode**, select **Load unpacked**, and choose `dist`. Clicking the extension toolbar icon opens `index.html` in a new browser tab. The manifest loads `background.js` as the service worker and `content.js` only on the configured Nusuk Group List route.

## Message flow

1. The toolbar click opens the dashboard with the originating tab ID in its URL.
2. The dashboard requests a snapshot from the background worker for that tab.
3. The worker checks the tab URL and requests a page snapshot from the content script.
4. The content script inspects visible semantic table/grid rows and returns group number, name, state, eligibility, and checkbox state.
5. A `MutationObserver` plus delegated checkbox events publishes changed snapshots through the worker to the matching dashboard tab.

The content script accepts only one unambiguous visible semantic table with headers that identify group number, name, and state. It does not rely on Nusuk-specific CSS selectors or inspect network traffic. Checkbox values are `selected`, `not-selected`, or `unknown`; unknown states are shown as unknown, and preparation is blocked while any eligible row has unknown selection state.

Counts cover rows visible in the current rendered viewport. Paginated or virtualized rows outside that viewport are not inferred.

## Privacy and interaction limits

- Only visible group table text and checkbox state are read. Credentials, cookies, tokens, and authentication data are not accessed or transmitted.
- No API endpoint is called.
- CAPTCHA remains user-driven; there is no solving or bypass code.
- Preparation only records selected group data in the dashboard. It does not click Nusuk controls or submit groups.
- The manifest declares `activeTab` and a content-script match restricted to the group-list route.

If the page uses an unrecognized layout, provide sanitized HTML for the visible table: the table/grid element, its complete header row, one eligible data row, one ineligible data row if available, and the row checkbox markup in both selected and unselected states. Include the closest parent element if rows are rendered as `div`s. Remove names, group numbers, and any account identifiers before sharing. A network response is not needed for this DOM-only reader.

## Backend API

See [backend/README.md](backend/README.md) for MongoDB setup, authentication, API endpoints, and configuration. Set VITE_API_URL at frontend build time to enable backend requests. The dashboard still works as a local demo without a configured API or account token.

