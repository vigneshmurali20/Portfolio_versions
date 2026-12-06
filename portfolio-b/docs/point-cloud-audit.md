# Point cloud audit: a LiDAR-style template vs this site

Reviewed: the Norrvik template's home, platform, projects (list and detail), atlas, live model, field reports and contact pages, by rendering each page and reading its client bundle. Findings are used as technique only; no code or data was copied.

## How their particles form clear structures
- **One budgeted buffer.** About 120k points in one `Points` object, split into four categories: ground 24,000, structure 91,760, hot 3,000, live 1,240. Every scene fills the same budget, so scenes morph point-for-point.
- **Primitives, not noise.** A builder samples lines, box edges, quads, outlines, rings and posts into that buffer. Edges are sampled densely and evenly, faces sparsely. That edge density is what makes a building read as a building.
- **Small fixed points.** Size is `uSize * size / depth`, clamped to 1 to 26 px. Each point carries its own colour, alpha, size and pulse code.
- **Restrained palette.** Cream points on near-black, one blue accent for data. Heat and flags are blue, everything else cream.
- **Shader life.** Scan bands, ripples, idle shimmer, rare glints on hot points, an intro scan that reveals points as a plane passes, live rising columns.
- **Morphing.** Points are sorted spatially (by height, angle, radius) before morphing, so a scene change flows coherently instead of scrambling.
- **Interaction.** Drag to orbit with inertia, arrow keys, hover parallax, scene buttons, annotation flags projected onto the cloud, a drone with a scan cone.

## UI around it
- A HUD layer: mono labels, `Fig. NN / Title / Detail` captions, a ruler down the left edge, live yaw/pitch/scan read-outs, a stats bar with four scene tabs.
- Other pages reuse the same language: live-model viewer (layers, section cut, measure tool), atlas as a dot-matrix world map, projects as a filterable table.

## Gaps in this site before the change
- Buildings were translucent boxes plus a few lines: no edge-density cue, no window lattice, no floors.
- Points were uniform dust; the page backdrop used sparse particle scenes that did not read as a city.
- Interaction was a cursor drone only; the background did not respond to the pointer.

## What changed (src/cityCloud.js)
- The city is built from edge-sampled boxes, window lattices with floor lines and lit windows, set-back crowns, antennas with beacons, rooftop plant, slab roofs with panel seams, dotted avenues, rings, overpasses, river, routes, park outlines and trees. One `Points` call, about 275k points on desktop, 70k on mobile.
- Pointer: ripples on move and click, building pick with a read-out tag (id, height, floors), the picked building lights in the signal colour.
- Same city carries behind every section with per-layer yaw, tint and brightness; the scroll wave ignites it before each cut.

## Not done
- Drag to orbit the city, morphing between scenes, a stats bar and a left ruler: left out so the hero keeps its own layout and scroll.
