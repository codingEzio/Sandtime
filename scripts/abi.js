// ABI v2. This module is vendored so a checkout can also run standalone.
export async function observe(entry, id, managed, size = () => 0) {
  const start = performance.now();
  let startup = 0, total = 0, cursor = 0;
  const window = [];
  const digest = managed
    ? await crypto.subtle.digest("SHA-256", Deno.readFileSync(entry))
    : new Uint8Array();
  const revision =
    Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
      .join("").slice(0, 16) || "standalone";
  let logFile, limit = 1048576;
  if (managed) {
    if (Deno.env.get("ZP_ID") !== id) throw Error("Unexpected unit");
    const config = Deno.readTextFileSync(
      Deno.env.get("ZP_CONFIG_DIR") + "/config.toml",
    );
    if (!/^schema\s*=\s*1\s*$/m.test(config)) {
      throw Error("Configuration schema");
    }
    limit = Number(config.match(/^log_bytes\s*=\s*(\d+)\s*$/m)?.[1] ?? limit);
    if (!(limit >= 4096 && limit <= 16777216)) throw Error("Invalid log limit");
    logFile = Deno.env.get("ZP_LOG_DIR") + "/" + id + ".jsonl";
  }
  function log(evt, ms = 0, err = null) {
    if (!logFile) return;
    try {
      if (Deno.statSync(logFile).size >= limit) {
        Deno.renameSync(logFile, logFile + ".1");
      }
    } catch (e) {
      if (!(e instanceof Deno.errors.NotFound)) throw e;
    }
    Deno.writeTextFileSync(
      logFile,
      JSON.stringify({
        ts: new Date().toISOString(),
        lvl: err ? "error" : "info",
        id,
        evt,
        ms,
        err,
      }) + "\n",
      { append: true, create: true, mode: 0o600 },
    );
  }
  const servers = [];
  Deno.addSignalListener("SIGTERM", async () => {
    await Promise.all(servers.map((s) => s.shutdown()));
    log("shutdown", performance.now() - start);
  });
  return {
    track(server) {
      servers.push(server);
      startup = performance.now();
      log("listen", startup);
      return server;
    },
    wrap(handler) {
      return async (req, info) => {
        const t = performance.now();
        total++;
        try {
          return await handler(req, info);
        } catch (e) {
          log("request", performance.now() - t, e.name);
          throw e;
        } finally {
          window[cursor++ % 512] = performance.now() - t;
        }
      };
    },
    health(db_ok = true) {
      return Response.json({
        ok: db_ok,
        id,
        version: "2",
        revision,
        pid: Deno.pid,
        uptime_s: (performance.now() - start) / 1000,
        db_ok,
      }, {
        status: db_ok ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      });
    },
    metrics() {
      const sorted = window.toSorted((a, b) => a - b);
      const quantile = (p) => sorted[Math.ceil(sorted.length * p) - 1] ?? 0;
      return Response.json({
        startup_ms: startup,
        rss_bytes: Deno.memoryUsage().rss,
        req_total: total,
        p50_ms: quantile(.5),
        p95_ms: quantile(.95),
        db_bytes: size(),
      }, { headers: { "Cache-Control": "no-store" } });
    },
  };
}
