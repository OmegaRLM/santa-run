# Santa Run neighborhood extracts

Both GeoJSON extracts are derived from © OpenStreetMap contributors and distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Attribution](https://www.openstreetmap.org/copyright).

## Secretariat Way, Farmington, Utah

[Source OSM XML](https://api.openstreetmap.org/api/0.6/map?bbox=-111.922,40.9794,-111.9168,40.9834), downloaded December 16, 2026. Run `node extract.mjs "path/to/map.osm" farmington` to regenerate farmington.geojson from the snapshot. The simple-way conversion keeps street paths, turning circle positions, building outlines, classification and source IDs. It retains public house numbers and street names for local search on 112 homes and excludes contributor metadata.

The extract includes 113 houses, 25 garages, 7 terraces and 15 unclassified buildings. Ten tagged houses are marked for delivery. Other buildings are scenery. The map lacks building heights and floor counts, so roofs use the five-meter default. Road widths, turning circle radii, trees and decorations are illustrative. Building completeness has not been independently verified.

## East Dakota Avenue, Denver, Colorado

Map data © OpenStreetMap contributors. [Attribution and copyright](https://www.openstreetmap.org/copyright). The bundled derivative database denver.geojson is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Retain attribution and license notices when redistributing. The GeoJSON is served alongside the game.

[Source OSM XML](https://api.openstreetmap.org/api/0.6/map?bbox=-104.976,39.708,-104.972,39.711), retrieved December 16, 2026. To regenerate from a downloaded snapshot, run `node extract.mjs path/to/map.osm` from the project root. The live source can change.

The extract keeps selected named roads, alleys and building ways near the crossing. Complete road ways can extend beyond the play area. The conversion strips contributor metadata, retains public house numbers and street names for local search on 78 homes, keeps way IDs and relevant height and classification tags, and adds a game origin and ten route IDs. The XML script handles simple ways only. It is specific to this snapshot.

The 171 footprints include 73 houses, 5 residential buildings, 81 garages, 11 sheds and one unspecified building (way/1267715994). The unspecified building stays scenery. The two main rows of homes run north and south of East Dakota Avenue between South Corona and South Downing. The cross street creates a break between rows. Coverage thins at the cropped edges. The map has not been checked against an independent site survey. Snow, trees, facade colors, window placements and delivery designations are artistic additions.
