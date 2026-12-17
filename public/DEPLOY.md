# Santa Run static build

Extract the ZIP and serve the folder containing index.html over HTTP or HTTPS. Keep the assets folder, both GeoJSON files and the notices alongside index.html. A subdirectory works. Opening index.html directly from disk will prevent map loading. Use a desktop browser with WebGL 2 and a keyboard.

The ZIP contains the playable static site. No build tools, keys, accounts, or database are needed to serve it. To rebuild from the separate source workspace, run npm install and npm run build. Archive the contents of dist, with index.html at the archive root.

## Internet access

The Farmington and Denver fixtures load from the static site. Optional online search requires HTTPS access to https://photon.komoot.io and https://overpass.private.coffee in the browser. Allow these origins in connect-src if using a Content Security Policy. The app submits text only on Search. It sends rounded map bounds to the Overpass service. Both services may be unavailable, and OpenStreetMap coverage varies.

This configuration is for occasional local playtests. For wider distribution, provision suitable endpoints and rebuild with VITE_PHOTON_URL and VITE_OVERPASS_URL set to the complete CORS-enabled search and interpreter URLs. Update the provider notice in index.html if changing services. Anything included in a browser build is public. Keep secret keys out of it.

Review the [Photon demo usage guidance](https://github.com/komoot/photon#demo-server) and [Private.coffee service terms](https://overpass.private.coffee/) before scaling up.

Map data © OpenStreetMap contributors, ODbL 1.0. See DATA.md. The game uses Three.js under the MIT License, see THREE-LICENSE.txt.
