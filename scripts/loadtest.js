// Stepped load test: ramps concurrent connections and reports throughput, latency and errors.
//   node scripts/loadtest.js <baseUrl> [path=/listings] [stages=10,50,100,200] [seconds=15]
// Each "connection" behaves like a user who requests a page as soon as the previous one
// returns, so it is a much heavier load than the same number of real visitors.
const autocannon = require("autocannon");

const base = process.argv[2] || "http://localhost:8080";
const path = process.argv[3] || "/listings";
const stages = (process.argv[4] || "10,50,100,200").split(",").map(Number);
const duration = Number(process.argv[5] || 15);

function run(connections) {
    return new Promise((resolve, reject) => {
        autocannon({ url: base + path, connections, duration, timeout: 30, headers: { "user-agent": "wanderlust-loadtest" } }, (err, r) => (err ? reject(err) : resolve(r)));
    });
}

(async () => {
    console.log(`Load test ${base}${path}, ${duration}s per stage\n`);
    console.log("conns | req/s | p50 ms | p97.5 ms | p99 ms | max ms | 2xx    | non-2xx | errors/timeouts");
    console.log("------|-------|--------|----------|--------|--------|--------|---------|----------------");
    const rows = [];
    for (const c of stages) {
        const r = await run(c);
        const row = {
            connections: c,
            rps: Math.round(r.requests.average),
            p50: r.latency.p50, p975: r.latency.p97_5, p99: r.latency.p99, max: r.latency.max,
            ok: r["2xx"], non2xx: r.non2xx, errors: r.errors + r.timeouts,
        };
        rows.push(row);
        console.log(`${String(c).padEnd(5)} | ${String(row.rps).padEnd(5)} | ${String(row.p50).padEnd(6)} | ${String(row.p975).padEnd(8)} | ${String(row.p99).padEnd(6)} | ${String(row.max).padEnd(6)} | ${String(row.ok).padEnd(6)} | ${String(row.non2xx).padEnd(7)} | ${row.errors}`);
    }
    console.log("\nJSON:" + JSON.stringify(rows));
})();
