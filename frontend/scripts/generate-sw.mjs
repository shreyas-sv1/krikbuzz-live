import {
  readdir,
  readFile,
  writeFile
} from "node:fs/promises";

import path from "node:path";
import { createHash } from "node:crypto";

const dist = path.resolve("dist");

async function walk(directory) {
  const entries = await readdir(directory, {
    withFileTypes: true
  });

  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(
      directory,
      entry.name
    );

    if (entry.isDirectory()) {
      files.push(...await walk(fullPath));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

const files = (await walk(dist))
  .filter(file =>
    !file.endsWith(".map") &&
    file !== path.join(dist, "sw.js")
  )
  .sort();

const hash = createHash("sha256");

hash.update(
  await readFile(new URL(import.meta.url))
);

for (const file of files) {
  hash.update(path.relative(dist, file));
  hash.update(await readFile(file));
}

const version = hash.digest("hex").slice(0, 12);

const assets = files.map(file =>
  "/" + path.relative(dist, file)
    .split(path.sep)
    .join("/")
);

const worker = `
const CACHE_NAME = "krikbuzz-app-${version}";
const ASSETS = ${JSON.stringify(assets)};
const ASSET_PATHS = new Set(ASSETS);

// Cache the application during installation
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(
        ASSETS.map(url =>
          new Request(url, { cache: "reload" })
        )
      )
    )
  );
});

// Remove outdated application caches
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith("krikbuzz-app-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Serve the application offline
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname === "/ws"
  ) {
    return;
  }

  // Serve the cached HTML if offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);

        return await cache.match("/index.html")
          || Response.error();
      })
    );

    return;
  }

  // Serve previously cached application assets
  if (ASSET_PATHS.has(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME)
        .then(async cache => {
          return await cache.match(url.pathname, {
            ignoreVary: true
          }) || fetch(request);
        })
    );
  }
});

// Receive cricket milestone notifications
self.addEventListener("push", event => {
  let payload = {};

  try {
    if (event.data) {
      const parsed = event.data.json();

      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      ) {
        payload = parsed;
      }
    }
  } catch {
    payload = {};
  }

  const title =
    typeof payload.title === "string"
      ? payload.title
      : "Krikbuzz Live";

  const options = {
    body:
      typeof payload.body === "string"
        ? payload.body
        : "Open Krikbuzz Live for match updates.",

    icon: "/icon-192.png",

    tag:
      typeof payload.tag === "string"
        ? payload.tag
        : "krikbuzz-update",

    data: {
      url: "/"
    }
  };

  event.waitUntil(
    self.registration.showNotification(
      title,
      options
    )
  );
});

// Open the live match when a notification is clicked
self.addEventListener("notificationclick", event => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const targetUrl = new URL(
        "/",
        self.location.origin
      ).href;

      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true
      });

      for (const client of windows) {
        if (
          new URL(client.url).origin ===
          self.location.origin
        ) {
          return client.focus();
        }
      }

      return self.clients.openWindow(targetUrl);
    })()
  );
});
`;

await writeFile(
  path.join(dist, "sw.js"),
  worker,
  "utf8"
);

console.log(
  "Service worker generated successfully!"
);

console.log(
  "Precached application files:", assets.length
);

console.log(
  "Push notification handlers included!"
);

console.log("Cache version:", version);