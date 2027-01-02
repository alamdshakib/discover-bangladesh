import { useLayoutEffect, useMemo, useRef } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { getSpotElevation } from '@data';
import { gsap, MEDIA } from '@animations';
import { BANGLADESH_EXTERIOR_BORDER, bangladeshDivisions } from '@utils';

const MAP_W = 360;
const MAP_H = 216;
const ELEV_W = 360;
const ELEV_H = 116;

function formatOverlandHours(totalKm) {
  if (!totalKm || totalKm <= 0) return '0h';
  const estRoadKm = totalKm * 1.32;
  const totalMinutes = Math.round((estRoadKm / 48) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `~${mins}m`;
  if (mins === 0) return `~${hours}h`;
  return `~${hours}h ${String(mins).padStart(2, '0')}m`;
}

/** Smooth Catmull-Rom cubic Bezier spline SVG path + area path for elevation points. */
function buildSmoothProfilePaths(points, baseY) {
  if (points.length === 0) return { lineD: '', areaD: '' };
  if (points.length === 1) {
    const p = points[0];
    return {
      lineD: `M ${p.x - 18} ${p.y} L ${p.x + 18} ${p.y}`,
      areaD: `M ${p.x - 18} ${baseY} L ${p.x - 18} ${p.y} L ${p.x + 18} ${p.y} L ${p.x + 18} ${baseY} Z`,
    };
  }

  let lineD = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(baseY, p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baseY, p2.y - (p3.y - p1.y) / 6);

    lineD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const areaD = `${lineD} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  return { lineD, areaD };
}

/**
 * Pure D3 + SVG Cartographic Route Map & Topographic Elevation Profile
 * (zero WebGL contexts so 3D Relief Map resources stay untouched).
 */
export function RouteElevationVisualizer({ spots, totalKm, onSelectSpot, onVisualizeOnMap }) {
  const containerRef = useRef(null);
  const routeKey = spots.map((s) => s.id).join(',');

  const {
    fillPathD,
    outlinePathD,
    waypoints,
    bezierArcs,
    elevPoints,
    elevPaths,
    peakM,
    overlandLabel,
    baseY,
  } = useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [24, 14],
        [MAP_W - 24, MAP_H - 14],
      ],
      bangladeshDivisions
    );
    const pathGen = geoPath(projection);

    const pts = spots.map((spot, idx) => {
      const lng = spot?.coordinates?.lng;
      const lat = spot?.coordinates?.lat;
      const projected =
        Number.isFinite(lng) && Number.isFinite(lat)
          ? projection([lng, lat]) || [MAP_W / 2, MAP_H / 2]
          : [MAP_W / 2, MAP_H / 2];
      return {
        spot,
        index: idx + 1,
        x: Number(projected[0].toFixed(1)),
        y: Number(projected[1].toFixed(1)),
        elev: getSpotElevation(spot),
      };
    });

    const arcs = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const nx = dist > 1 ? -dy / dist : 0;
      const ny = dist > 1 ? dx / dist : -1;
      const lift = Math.min(28, Math.max(8, dist * 0.24));
      const cx = Number((midX + nx * lift).toFixed(1));
      const cy = Number((midY + ny * lift - Math.abs(lift) * 0.35).toFixed(1));
      arcs.push({
        key: `${a.spot.id}-${b.spot.id}`,
        d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`,
      });
    }

    const elevVals = pts.map((p) => p.elev);
    const peak = elevVals.length > 0 ? Math.max(...elevVals) : 0;
    const scaleMax = Math.max(peak * 1.15, 100);
    const padX = 28;
    const topY = 20;
    const chartBaseY = 92;
    const usableW = ELEV_W - padX * 2;
    const usableH = chartBaseY - topY;

    const ePts = pts.map((p, idx) => {
      const ratioX = pts.length === 1 ? 0.5 : idx / (pts.length - 1);
      const px = Number((padX + ratioX * usableW).toFixed(1));
      const py = Number((chartBaseY - (p.elev / scaleMax) * usableH).toFixed(1));
      return { ...p, x: px, y: py };
    });

    return {
      fillPathD: pathGen(bangladeshDivisions) || '',
      outlinePathD: pathGen(BANGLADESH_EXTERIOR_BORDER) || '',
      waypoints: pts,
      bezierArcs: arcs,
      elevPoints: ePts,
      elevPaths: buildSmoothProfilePaths(ePts, chartBaseY),
      peakM: peak,
      overlandLabel: formatOverlandHours(totalKm),
      baseY: chartBaseY,
    };
  }, [spots, totalKm]);

  // Animate Bezier route arcs (`strokeDashoffset`) + elevation curve whenever stop list changes
  useLayoutEffect(() => {
    const scope = containerRef.current;
    if (!scope || window.matchMedia(MEDIA.reduceMotion).matches) return undefined;

    const ctx = gsap.context(() => {
      const routePaths = scope.querySelectorAll('[data-route-arc-path]');
      routePaths.forEach((path, idx) => {
        const len = typeof path.getTotalLength === 'function' ? path.getTotalLength() : 160;
        gsap.fromTo(
          path,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: 0.72,
            delay: idx * 0.08,
            ease: 'power2.out',
            onComplete: () => {
              path.setAttribute('stroke-dasharray', '4 4');
            },
          }
        );
      });

      const elevCurve = scope.querySelector('[data-elev-curve]');
      if (elevCurve) {
        const len = typeof elevCurve.getTotalLength === 'function' ? elevCurve.getTotalLength() : 420;
        gsap.fromTo(
          elevCurve,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 0.85, ease: 'power3.out' }
        );
      }
    }, containerRef);

    return () => ctx.revert();
  }, [routeKey]);

  if (!spots || spots.length === 0) return null;

  return (
    <div
      ref={containerRef}
      data-route-elevation-visualizer
      className="mb-4 overflow-hidden rounded-2xl border border-line bg-[#EAE0D0]/65 dark:border-white/[0.1] dark:bg-[#111113]"
    >
      {/* 1. Cartographic D3 SVG Route Map (clickable to jump to 3D Relief Map) */}
      <div
        data-route-map-preview
        role={onVisualizeOnMap ? 'button' : undefined}
        tabIndex={onVisualizeOnMap ? 0 : undefined}
        aria-label={onVisualizeOnMap ? 'Visualize route on 3D Relief Map' : undefined}
        onClick={onVisualizeOnMap}
        onKeyDown={
          onVisualizeOnMap
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onVisualizeOnMap();
                }
              }
            : undefined
        }
        className={`relative border-b border-line px-3 pt-3 pb-2 transition-colors dark:border-white/[0.08] ${
          onVisualizeOnMap
            ? 'group cursor-pointer hover:bg-black/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink/30 dark:hover:bg-white/[0.03] dark:focus-visible:ring-white/30'
            : ''
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-mist uppercase">
            CARTOGRAPHIC ROUTE
          </span>
          <span className="font-mono text-[10px] text-ink-soft tabular-nums dark:text-zinc-400">
            {onVisualizeOnMap ? (
              <span className="transition-colors group-hover:text-ink dark:group-hover:text-stone-100">
                View on 3D Map ↗
              </span>
            ) : (
              `${spots.length} ${spots.length === 1 ? 'Waypoint' : 'Waypoints'}`
            )}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="h-44 w-full text-ink dark:text-stone-100"
          role="img"
          aria-label="Cartographic route map across Bangladesh"
        >
          <path d={fillPathD} fill="currentColor" fillOpacity="0.06" />
          <path
            d={outlinePathD}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {bezierArcs.map((arc) => (
            <path
              key={arc.key}
              data-route-arc-path
              d={arc.d}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.78"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          ))}

          {waypoints.map((wp) => (
            <g
              key={wp.spot.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectSpot?.(wp.spot.id);
              }}
              className="cursor-pointer"
            >
              <circle
                cx={wp.x}
                cy={wp.y}
                r="7.5"
                className="fill-ink stroke-[#FAF5EC] dark:fill-stone-100 dark:stroke-[#111113]"
                strokeWidth="1.5"
              />
              <text
                x={wp.x}
                y={wp.y + 3}
                textAnchor="middle"
                className="fill-[#FAF5EC] font-mono text-[8px] font-bold tabular-nums dark:fill-[#0A0A0B]"
              >
                {String(wp.index).padStart(2, '0')}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* 2. Topographic Elevation & Overland Telemetry Profile */}
      <div className="px-3 pt-2.5 pb-3">
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-mist uppercase">
            ELEVATION PROFILE
          </span>
          <span className="font-mono text-[10px] text-ink-soft tabular-nums dark:text-zinc-400">
            0m — {peakM}m Peak
          </span>
        </div>

        <svg
          viewBox={`0 0 ${ELEV_W} ${ELEV_H}`}
          className="h-24 w-full text-ink dark:text-stone-100"
          role="img"
          aria-label="Topographic elevation curve across stops"
        >
          <defs>
            <linearGradient id="db-route-elev-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <line
            x1="20"
            y1={baseY}
            x2={ELEV_W - 20}
            y2={baseY}
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />

          {elevPaths.areaD && (
            <path d={elevPaths.areaD} fill="url(#db-route-elev-grad)" />
          )}

          {elevPaths.lineD && (
            <path
              data-elev-curve
              d={elevPaths.lineD}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.82"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          )}

          {elevPoints.map((pt) => (
            <g key={`elev-${pt.spot.id}`}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                className="fill-ink stroke-[#FAF5EC] dark:fill-stone-100 dark:stroke-[#111113]"
                strokeWidth="1.5"
              />
              <text
                x={pt.x}
                y={Math.max(12, pt.y - 7)}
                textAnchor="middle"
                className="fill-current font-mono text-[8.5px] font-medium opacity-75 tabular-nums"
              >
                {pt.elev}m
              </text>
              <text
                x={pt.x}
                y={baseY + 14}
                textAnchor="middle"
                className="fill-current font-mono text-[8.5px] opacity-55 tabular-nums"
              >
                {String(pt.index).padStart(2, '0')}
              </text>
            </g>
          ))}
        </svg>

        {/* 3-Metric Architectural Readout */}
        <div className="mt-2 grid grid-cols-3 gap-2 border-t border-line pt-2.5 dark:border-white/[0.08]">
          <div>
            <p className="font-mono text-[9px] tracking-[0.16em] text-mist uppercase">
              Air Distance
            </p>
            <p
              data-route-total-km
              className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums dark:text-stone-100"
            >
              {totalKm} km
            </p>
          </div>
          <div>
            <p className="font-mono text-[9px] tracking-[0.16em] text-mist uppercase">
              Est. Overland
            </p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums dark:text-stone-100">
              {overlandLabel}
            </p>
          </div>
          <div>
            <p className="font-mono text-[9px] tracking-[0.16em] text-mist uppercase">
              Peak Altitude
            </p>
            <p
              data-route-peak-m
              className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums dark:text-stone-100"
            >
              {peakM} m
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
