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

Bento compartments use equal rows/columns. Arbitrary T-shaped dividers, rounded tray corners, vertical splitting and editable curved outlines are not implemented. The 1 mm chamfer is the inner top rim; it is not a projecting flange. No support-free physical print has been verified. Browser UI verification was blocked in the creation environment; automated mesh and archive tests passed.

## Verification

Run `node test.js`. The suite checks 26 meshes across individual and bento layouts, 180/220/256/300 mm print volumes, joints on/off, chamfer on/off, closed and consistently oriented edges, positive volume, STL byte counts, and invalid dimensions/overlap rejection. A representative assembly was also checked for zero inter-part overlap. `unzip -t qa/sample.3mf` checks archive integrity.

## GitHub Pages

Create an empty repository, upload `index.html`, `style.css`, `app.js`, `geometry.js` and `.nojekyll` to the root of its main branch. In Settings → Pages, choose **Deploy from a branch**, **main**, **/(root)** and Save. GitHub supplies the final site URL. No build workflow or paid service is needed.

Source repository: https://github.com/edsondasilvajr/gridless

## Implementation

Original BSP solid geometry and conforming triangulation; binary STL, ZIP CRC32 and core 3MF serialization; SVG plan editor; Canvas 3D renderer. No third-party runtime assets or network requests.
