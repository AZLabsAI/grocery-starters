import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse(readFileSync(new URL("../public/manifest.json", import.meta.url)));

for (const { slug } of manifest) {
  test(`run ${slug} without credentials or package installation`, { timeout: 7000 }, async (t) => {
    const server = spawn(process.execPath, [`apps/${slug}/start.mjs`], {
      cwd: root,
      env: { PORT: "0", HOST: "127.0.0.1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    t.after(async () => {
      if (server.exitCode === null && server.signalCode === null) {
        const stopped = once(server, "exit");
        server.kill();
        await stopped;
      }
    });
    const endpoint = await new Promise((resolve, reject) => {
      let log = "";
      server.stdout.setEncoding("utf8").on("data", (chunk) => {
        log += chunk;
        const url = log.match(/http:\/\/(?:127\.0\.0\.1|localhost):(\d+)/);
        if (url) resolve(`http://127.0.0.1:${url[1]}/`);
      });
      server.stderr.on("data", (chunk) => {
        log += chunk;
      });
      server.once("exit", (code) => reject(new Error(`Server exited ${code} before listening. ${log}`)));
      server.once("error", reject);
    });
    const page = await fetch(endpoint);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(page.url.includes(slug) || html.includes(slug), `Expected ${slug} selected by its launcher`);
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(([, name]) => name);
    assert.ok(assets.length >= 3);
    await Promise.all(assets.map(async (name) => {
      const url = new URL(name, endpoint);
      assert.equal(url.origin, new URL(endpoint).origin);
      const response = await fetch(url);
      assert.equal(response.status, 200, name);
      assert.ok((await response.text()).length > 10);
    }));
    for (const path of [".env", "server.mjs", ".git/config", "unknown.html"]) {
      const denied = await fetch(endpoint + path);
      assert.equal(denied.status, 404, path);
    }
  });
}
