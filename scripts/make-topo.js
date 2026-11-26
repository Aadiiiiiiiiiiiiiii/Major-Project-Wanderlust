// Generates the topographic contour-line backgrounds used across the site.
// Run with: node scripts/make-topo.js
const fs = require("fs");
const path = require("path");

function rng(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
}

function ring(cx, cy, r, phase, wobble, rand) {
    const pts = [];
    const steps = 48;
    const k1 = 2 + Math.floor(rand() * 3);
    const k2 = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rr = r * (1 + wobble * Math.sin(k1 * a + phase) + wobble * 0.6 * Math.cos(k2 * a + phase * 1.7));
        pts.push([cx + rr * Math.cos(a), cy + rr * 0.82 * Math.sin(a)]);
    }
    // Catmull-Rom to cubic Bezier for smooth closed curves
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < steps; i++) {
        const p0 = pts[(i - 1 + steps) % steps], p1 = pts[i], p2 = pts[(i + 1) % steps], p3 = pts[(i + 2) % steps];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + "Z";
}

function topo({ seed, stroke, opacity, width = 1200, height = 600 }) {
    const rand = rng(seed);
    const peaks = [
        [width * 0.18, height * 0.3, 9],
        [width * 0.72, height * 0.62, 11],
        [width * 0.95, height * 0.08, 6],
        [width * 0.42, height * 1.02, 7],
    ];
    let paths = "";
    for (const [cx, cy, n] of peaks) {
        const phase = rand() * Math.PI * 2;
        for (let i = 1; i <= n; i++) {
            paths += `<path d="${ring(cx, cy, 22 * i + rand() * 6, phase + i * 0.18, 0.08 + i * 0.006, rand)}"/>`;
        }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1.1">${paths}</g></svg>`;
}

const out = path.join(__dirname, "..", "public", "img");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "topo-light.svg"), topo({ seed: 7, stroke: "#0E5E6F", opacity: 0.13 }));
fs.writeFileSync(path.join(out, "topo-dark.svg"), topo({ seed: 21, stroke: "#F2A007", opacity: 0.28 }));
console.log("Wrote topo-light.svg and topo-dark.svg");
