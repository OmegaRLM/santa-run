# Santa Run

Use Node 24 or newer. Run `npm install` on a fresh checkout, then `npm run dev`. Open the local URL printed by Vite. Run `npm test` for simulation tests and `npm run build` to type-check and generate the static site in dist. Serve dist over HTTP. The two bundled neighborhoods work without an external map service.

## Find a place

Enter an address with city and country, a street, latitude and longitude, or a full Google Maps URL containing @latitude,longitude. Map links use the viewport center. Shortened URLs are unsupported. Search for a nearby public street if you prefer to avoid submitting your address. Select a match, check the roof, and press Build route. Gold marks home and red marks the nine other stops.

Only submitted text searches go to Photon. A selected result or coordinates trigger an Overpass request (Private.coffee, then overpass-api.de on service failure unless VITE_OVERPASS_URL is set) for an approximately 500 m square centered on a rounded location. The providers receive normal network metadata. Roof confirmation, replay and local address filtering happen in the browser. Reloading clears the generated area. Cancel preserves the previous route. The live loader requires roads and at least ten distinct eligible buildings within 210 m of the chosen home. It excludes buildings at or near flight altitude from scoring and limits scenery height to 15 m.

See [deployment notes](public/DEPLOY.md) for hosting and provider configuration.

## Flight

Choose your home optionally before flying a bundled route. Search the bundled neighborhood by house number and street or click a light roof. Confirm the gold highlight. This picker runs locally and your selection stays in memory for replays.

With a home selected, deliver to nine red roofs first. A premature home hit breaks the streak. The last delivery earns exactly 500 points. If the home was outside the original ten, it replaces the most distant stop. Without a home selection the standard ten-stop route applies.

Press Enter to start or replay. Turn with A/D, adjust speed with W/S, or use the arrows. The camera stays north-up. The sleigh turns inward past the edge of the delivery area. Tap Space once per gift. G toggles the projected impact ring and M mutes the synthesized sound effects.

Fly straight for the first delivery. At about 1.25 seconds the guide should be turquoise over the first roof. Red roofs need gifts, green roofs are complete. Each delivery earns 100 points plus 50 from the third consecutive success onward. A repeat, scenery hit or ground impact resets the streak.

## Neighborhoods

Farmington, Utah opens by default. Switch between Secretariat Way and East Dakota Avenue on the start or results screen. Direct links use `?map=farmington` or `?map=denver`. If the Farmington fixture fails to load or has too few targets, the game loads Denver with a notice.

See [the map notes](public/DATA.md). Each route has ten stops selected from mapped homes. Change targets in extract.mjs to choose a different route. The importer is specific to the two XML snapshots. The GeoJSON normalizer and physics in game.ts are independent of the renderer.

For the next playtest, ask a Denver resident to identify the crossing from the flight view, then compare a new player's first three rounds with and without the landing guide. Recognition, completeness against current conditions, and difficulty still need human evaluation.
