import bangladeshDivisions from '../data/bangladeshDivisions.json';

/**
 * Extracts only the outer national boundary & coastline of Bangladesh from the
 * 8-division GeoJSON FeatureCollection by canceling shared interior borders.
 */
export function buildExteriorMultiLine(featureCollection) {
  const quantize = (pt) => `${pt[0].toFixed(4)},${pt[1].toFixed(4)}`;
  const coordLookup = new Map();
  const edgeCounts = new Map();

  const ingestRing = (ring) => {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const pA = ring[i];
      const pB = ring[i + 1];
      const kA = quantize(pA);
      const kB = quantize(pB);
      if (kA === kB) continue;

      if (!coordLookup.has(kA)) coordLookup.set(kA, pA);
      if (!coordLookup.has(kB)) coordLookup.set(kB, pB);

      const undirectedKey = kA < kB ? `${kA}|${kB}` : `${kB}|${kA}`;
      const prev = edgeCounts.get(undirectedKey);
      if (prev) {
        prev.count += 1;
      } else {
        edgeCounts.set(undirectedKey, { a: kA, b: kB, count: 1 });
      }
    }
  };

  for (const feature of featureCollection.features || []) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(ingestRing);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly.forEach(ingestRing));
    }
  }

  const adj = new Map();
  const exteriorEdges = [];
  let edgeId = 0;

  for (const entry of edgeCounts.values()) {
    if (entry.count !== 1) continue;
    const id = edgeId++;
    exteriorEdges.push({ id, a: entry.a, b: entry.b });
    if (!adj.has(entry.a)) adj.set(entry.a, []);
    if (!adj.has(entry.b)) adj.set(entry.b, []);
    adj.get(entry.a).push({ to: entry.b, id });
    adj.get(entry.b).push({ to: entry.a, id });
  }

  const used = new Uint8Array(exteriorEdges.length);
  const chains = [];

  const traceFrom = (startKey) => {
    const firstHop = (adj.get(startKey) || []).find((n) => !used[n.id]);
    if (!firstHop) return null;
    used[firstHop.id] = 1;

    const keys = [startKey, firstHop.to];
    let curr = firstHop.to;
    while (curr !== startKey) {
      const next = (adj.get(curr) || []).find((n) => !used[n.id]);
      if (!next) break;
      used[next.id] = 1;
      keys.push(next.to);
      curr = next.to;
    }
    return keys.map((k) => coordLookup.get(k));
  };

  for (const [node, neighbors] of adj.entries()) {
    if (neighbors.length % 2 === 1) {
      const chain = traceFrom(node);
      if (chain && chain.length > 1) chains.push(chain);
    }
  }

  for (const edge of exteriorEdges) {
    if (used[edge.id]) continue;
    const chain = traceFrom(edge.a);
    if (chain && chain.length > 1) chains.push(chain);
  }

  chains.sort((a, b) => b.length - a.length);

  return {
    type: 'MultiLineString',
    coordinates: chains,
  };
}

export const BANGLADESH_EXTERIOR_BORDER = buildExteriorMultiLine(bangladeshDivisions);
export { bangladeshDivisions };
