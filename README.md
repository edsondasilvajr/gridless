# Gridless — Drawer Planner by Kakareco Lab

A browser-local drawer organizer designer. No installation, account, external libraries, build tools, or server are required. Open `index.html` in a modern browser, or use the standalone HTML included in the deliverable.

## Features

- Individual trays: position and resize with drag handles or exact numeric dimensions; overlap and drawer-boundary validation.
- Bento organizer: one perimeter with shared walls; configurable 1–8 rows and columns.
- Adjustable drawer width/depth, organizer height, drawer clearance, print volume XYZ, wall and base thickness, top inner rim chamfer, joint clearance.
- Automatic splitting in X and Y. Tabs and margin are included in piece sizes. Z is validated; this version does not stack parts vertically.
- Through-base dovetail joints, assembled by lowering one piece into the adjacent piece. These joints have not been physically print-tested.
- 2D editor and orbitable 3D preview using the same geometry as exports.
- Binary STL files in a ZIP; core 3MF with separate objects, either laid out side by side or in assembly positions. 3MF is geometry only, not a Bambu Studio print profile or pre-arranged multi-plate project. Arrange separate objects in the slicer.
- Project save/open (JSON), browser-local autosave.

All dimensions are millimetres. Print flat, open side up. Check the printer's actual usable volume, including any excluded areas, before entering dimensions. Print a small joint test before committing to a large organizer. The base joints are intended for drawer use, not load-bearing applications.

## Limits of this first version

Bento compartments use equal rows/columns. Arbitrary T-shaped dividers, rounded tray corners, vertical splitting and editable curved outlines are not implemented. The 1 mm chamfer is the inner top rim; it is not a projecting flange. No support-free physical print has been verified. The published interface was checked in a browser; automated mesh and archive tests passed.

## Verification

Run `node test.js`. The suite checks 26 meshes across individual and bento layouts, 180/220/256/300 mm print volumes, joints on/off, chamfer on/off, closed and consistently oriented edges, positive volume, STL byte counts, and invalid dimensions/overlap rejection. A representative assembly was also checked for zero inter-part overlap. `unzip -t qa/sample.3mf` checks archive integrity.

## GitHub Pages

Create an empty repository, upload `index.html`, `style.css`, `app.js`, `geometry.js` and `.nojekyll` to the root of its main branch. In Settings → Pages, choose **Deploy from a branch**, **main**, **/(root)** and Save. GitHub supplies the final site URL. No build workflow or paid service is needed.

Source repository: https://github.com/edsondasilvajr/gridless

## Implementation

Original BSP solid geometry and conforming triangulation; binary STL, ZIP CRC32 and core 3MF serialization; SVG plan editor; Canvas 3D renderer. No third-party runtime assets or network requests.


## December 2026 update

- Load **805 × 429 example** for the recovered eight-tray layout, with 80 mm drawer height, 65 mm tray height, 2 mm walls/base and a 256 × 256 mm print bed. This produces ten pieces. Existing browser projects are retained; the example button explicitly replaces the current layout.
- Drag trays freely, including temporary overlap or movement outside the drawer. Invalid trays appear red and cannot be exported. Resize using all four edges and corners; snap aligns tray edges/corners and drawer bounds. Hold Alt to disable snapping. Numeric fields remain available.
- Dovetails default to 40% of the seam span and 10 mm depth. The female socket is offset perpendicular to the male faces by the selected clearance (default 0.10 mm). Dovetails are confined to the base.
- Optional internal wall tabs project 1 mm inside the tray, overlap 6 mm across print seams and have 0.5 mm chamfered corners. They mate with recessed walls and are independently selectable from base dovetails. The rim chamfer remains a separate control.
- Every export regenerates geometry from a snapshot of the current layout. ZIP and 3MF include that exact project JSON, and filenames contain timestamps. Separate-piece 3MF requires arrangement in the slicer; it is not a prearranged Bambu multi-plate project.
- `node test.js` checks mesh closure, winding, positive volume, build-volume bounds and zero collision between mating pieces for all four dovetail/tab combinations on the example. It also exercises the pure resize/snap operations. `node test-app.js` runs app/export integration with a minimal DOM adapter and parses the exported records. `unzip -t qa/drawer.3mf` and `unzip -t qa/drawer.zip` verify archive CRCs.
- These checks validate digital geometry and exports, not physical printer fit. No physical print test has been performed. Local browser QA was unavailable in the restricted execution environment.
