# Gridless — Drawer Planner by Kakareco Lab

Browser-local drawer organizer designer. No account, package installation or build step required.
Live site: https://edsondasilvajr.github.io/gridless/

## Layout editing

- Individual trays: drag freely, resize any edge/corner, or enter exact positions/dimensions. Double-click an edge to expand to the nearest tray or drawer boundary.
- Configurable tray gap (0–20 mm), default 0.5 mm in new layouts, is respected by snap, expansion and validation. Alt disables snap. Existing trays are not silently rearranged: use **Fit tray gap** to trim conflicting widths or depths without moving trays. If that is not possible within the 20 mm minimum, adjust the layout manually.
- Each tray can have its own height, limited by drawer height and printer Z. Trays without an explicit height inherit the default. Reducing drawer height clamps taller trays.
- Off-drawer trays remain selectable: the view automatically fits all trays when a drag finishes. The view stays fixed during a drag. Numeric position fields and the tray list remain available.
- Bento: use rows/columns as a starting layout; move horizontal/vertical dividers independently and resize their orange endpoints. Exact start X/Y and length controls, add/remove, and Apply rows / columns are available. Dividers attach to the base and may form T junctions or stop before another wall. Arbitrary angles and curves are not supported.
- Browser autosave plus JSON save/open. Older version-1 projects remain compatible. Height and divider data are preserved in saved projects and exports.

## Printing and geometry

- Editable walls, base, inner rim chamfer, usable print volume and drawer clearance.
- Automatic XY splitting; no vertical stacking. Dovetails and wall-tab allowances are included in split sizing.
- Independently selectable bottom dovetails and internal wall tabs.
- Dovetails default to 40% seam width and 10 mm depth, with 0.10 mm perpendicular clearance on the socket. Male dovetails occupy exactly Z=0 through base thickness; subtraction tools alone may overshoot. They do not create a 0.1 mm step, including where Bento dividers cross a seam.
- Internal laps project 1 mm into the cavity, extend 6 mm across a seam, and have 0.5 mm chamfered plan corners. The mating wall is recessed for clearance. The 1 mm top rim chamfer is a separate feature.
- 3D preview uses the export geometry. Binary STL ZIP and core 3MF (separate pieces or assembly) regenerate the current layout and embed its project JSON. Export filenames include timestamps.
- 3MF includes geometry only, not printer profiles or prearranged plates. Arrange separate objects in the slicer. Physical fit and support requirements still require a print test.

## Regression fixture and verification

`gridless-drawer-test.json` is preserved unchanged: drawer 805 × 429 × 80 mm, eight trays at 65 mm height, 256 × 256 mm print bed, ten printable pieces. Load it through Open project or use **805 × 429 example**.

Run from this directory:

```
node test.js
node test-app.js
node test-rounding.js
unzip -t qa/round-drawer.zip
unzip -t qa/round-drawer.3mf
unzip -t qa/round-drawer-assembled.3mf
unzip -t qa/drawer.3mf
unzip -t qa/drawer.zip
unzip -t qa/bento-custom.3mf
unzip -t qa/bento-custom.zip
```

Checks cover closed, consistently wound meshes; positive volumes; printer bounds; STL records; inter-part collisions; all dovetail/tab combinations on the fixture; individual heights; flush dovetails at divider crossings; 1 mm laps and chamfer dimensions; all resize edges, snap/gap/expansion and off-drawer bounds. App tests validate project migration, pointer double-click, height limits, drawer height reduction, export locking, and height/divider metadata in 3MF and reopened projects.

Browser QA covers the actual controls, movement, resizing, expansion, off-drawer visibility, Bento editing, 3D preview and export. Digital checks do not certify physical printer tolerances.

## GitHub Pages

Publish `index.html`, `style.css`, `geometry.js`, `editor.js`, `app.js` and `.nojekyll` at the root of `main`, with the full `vendor/` directory alongside them. Pages deploys from this branch. Keep the test fixture and tests alongside the source.
