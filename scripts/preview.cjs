// Diagnostic SVG from the actual generator; this does not emulate native rendering.
const {mkdirSync, writeFileSync} = require('node:fs');
const {generateMap} = require('../lib/generator.js');
const {palettes} = require('../lib/themes.js');
mkdirSync('preview', {recursive: true});
function render(scene, p) {
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${p.land}"/>`];
  for (const [rects, color] of [[scene.parks, p.park], [scene.buildings, p.building]]) {
    for (const r of rects) parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="3" fill="${color}"/>`);
  }
  if (scene.river.length) {
    const water = [...scene.river.map(([x, y]) => `${x - scene.riverWidth / 2},${y}`),
      ...scene.river.slice().reverse().map(([x, y]) => `${x + scene.riverWidth / 2},${y}`)].join(' ');
    parts.push(`<polygon points="${water}" fill="${p.water}"/>`);
  }
  const polyline = (points, color, width, extra = '') => parts.push(`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`);
  if (scene.highway.length) {
    const points = scene.highway.map(p => p.join(',')).join(' ');
    polyline(points, p.roadCasing, scene.highwayWidth + 6);
    polyline(points, p.highway, scene.highwayWidth);
    polyline(points, p.highwayMedian, 3);
    const horizontal = scene.highwayOrientation === 'horizontal';
    for (const side of [-1, 1]) {
      const offset = side * scene.highwayWidth / 4;
      const lane = scene.highway.map(([x, y]) => horizontal ? [x, y + offset] : [x + offset, y]);
      polyline(lane.join(' '), p.highwayMarking, 1.5, 'stroke-dasharray="12 10"');
    }
  }
  const radii = new Map(scene.roundabouts.map(({node, radius}) => [node, radius]));
  const endpoint = (from, to) => {
    const [x, y] = scene.nodes[from];
    const [dx, dy] = scene.nodes[to].map((n, i) => n - scene.nodes[from][i]);
    const t = (radii.get(from) ?? 0) / Math.hypot(dx, dy);
    return [x + dx * t, y + dy * t];
  };
  const line = (r, color, width) => polyline([endpoint(r.a, r.b), endpoint(r.b, r.a)].join(' '), color, width);
  for (const r of scene.roads) line(r, p.roadCasing, r.major ? 18 : 10);
  for (const r of scene.roads.filter(r => r.bridge)) line(r, p.roadCasing, 22);
  for (const r of scene.roads) line(r, r.major ? p.arterial : p.road, r.major ? 13 : 7);
  for (const {node, radius} of scene.roundabouts) {
    const [x, y] = scene.nodes[node];
    parts.push(`<circle cx="${x}" cy="${y}" r="${radius}" fill="${p.park}" stroke="${p.roadCasing}" stroke-width="18"/>`);
    parts.push(`<circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="${p.arterial}" stroke-width="13"/>`);
  }
  for (const path of scene.paths) polyline(path.join(' '), p.road, 3);
  for (const [x, y, r] of scene.trees) parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${p.label}"/>`);
  const route = scene.routeLine.join(' ');
  polyline(route, '#FFFFFF', 13); polyline(route, p.route, 8);
  for (const [[x, y], radius] of [[scene.routeLine[0], 8], [scene.routeLine.at(-1), 12]]) {
    parts.push(`<circle cx="${x}" cy="${y}" r="${radius + 4}" fill="white"/><circle cx="${x}" cy="${y}" r="${radius}" fill="${p.route}"/>`);
  }
  parts.push('</svg>');
  return parts.join('\n');
}
for (const name of Object.keys(palettes)) writeFileSync(`preview/${name}.svg`, render(generateMap(42), palettes[name]));
for (const feature of ['river', 'highway', 'none']) for (const parkSize of ['large', 'mixed']) {
  writeFileSync(`preview/${feature}-${parkSize}.svg`, render(generateMap(42, 'medium', {feature, parkSize}), palettes.light));
}
writeFileSync('preview/highway-horizontal.svg',
  render(generateMap(42, 'medium', {feature: 'highway', highwayOrientation: 'horizontal', parkSize: 'mixed'}), palettes.light));
console.log('Generated 10 SVG geometry previews in preview/ (not native screenshots).');
