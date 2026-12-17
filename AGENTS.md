# AGENTS.md — Santa Neighborhood Delivery

## Goal

Build a small Three.js browser game that answers two questions. Does a real neighborhood remain recognizable when rendered as a stylized Christmas village? Is it fun to time present drops from a moving sleigh?

The player flies Santa over a few familiar blocks and drops presents onto roof targets before time runs out. Think of the timing and momentum of a top-down bombing game, with gifts and comic misdeliveries. The eventual flow is **open a link → pick a neighborhood → fly a round**. Start with one bundled real neighborhood so the first build can run without a map service.

## First playable

- Use Three.js with Vite and TypeScript. Serve the prototype as a static browser app.
- Use one familiar neighborhood, roughly two or three blocks, with real building footprints and street paths. Bundle a local GeoJSON fixture with source and attribution.
- Show the sleigh with a low, slightly tilted overhead camera. Start with an orthographic follow camera. Tune zoom so the intended roof and the next few targets are visible while moving.
- Give the player steering with WASD or arrow keys and a single drop on Space. Keep the sleigh moving forward at a tunable speed and a fixed altitude. Show the controls before the round.
- Start with a 60-second round. End when time expires or every marked house receives a present. Provide immediate replay on the same block.

## Build the neighborhood

1. **Load at the start screen.** Read the local fixture and generate the scene before enabling Start. Later, feed the same pipeline from a bounded neighborhood query after the player selects a place.
2. **Normalize the data.** Convert GeoJSON longitude and latitude to local meters around a map origin using a local projection. Use X for east, Y for height, and negative Z for north. Carry each feature's source ID and source attribution. Keep polygon outer rings, holes, and multipart footprints. Skip malformed features and report how many were skipped.
3. **Classify buildings.** Use explicitly residential tags such as house, detached, or residential for delivery candidates. Exclude mapped garages and sheds from scoring. Render unclassified buildings as scenery. Permit explicit fixture overrides by source ID when a familiar block needs hand verification. A building with several footprint parts still counts as one delivery.
4. **Generate the scene.** Extrude each footprint into simple walls and a flat roof. Use a usable mapped height first, then estimate from floor count, then use a configurable default. Use flat snowy terrain and simple road strips. Give marked roofs a visible pending or delivered state. Add pitched roofs, chimney props, and richer effects after the playtest.
5. **Prepare collision data.** Store the building ID, local footprint, roof height, and target status alongside the mesh. Use the same footprint for the visual roof and hit detection, including holes. Treat each building part at its own roof height if the normalized data provides separate elevations.

Use OpenStreetMap building outlines and tags as the first data source. Evaluate Overture footprints if coverage is sparse. Inspect the fixture for missing buildings and ambiguous uses before calling it playable. Include source attribution in the app and keep source and redistribution details with any bundled extract. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright) · [Overture building schema](https://docs.overturemaps.org/schema/reference/buildings/building/)

## Present drops and scoring

A present starts at the sleigh's drop point with its horizontal velocity and falls under gravity. Use a fixed simulation step and check swept segments between positions so a fast gift can cross a roof plane between frames and still register. Check the impact position against the footprint at that elevation. Resolve the first valid roof or ground contact and consume the projectile once. Keep collision and scoring independent of Three.js rendering.

| Outcome | Prototype rule |
| --- | --- |
| First hit on a pending delivery roof | Mark delivered, award 100 points, advance the streak |
| Third and later consecutive deliveries | Add 50 bonus points per delivery while the streak lasts |
| Ground, scenery roof, or repeat delivery | Break the streak and show a short miss reaction |
| All houses delivered or timer reaches zero | Freeze scoring and show score, deliveries, and best streak |

Treat values, gravity, speed, camera angle, and altitude as playtest defaults. Show time, deliveries remaining, score, and current streak during play. Give hits a distinct sound or visual effect. Try an optional landing marker during tuning if players struggle to judge drift. Clear active gifts, delivery flags, and scoring state on replay.

## Implementation order

1. Load the fixture and render recognizable streets and several flat rooftops from the intended gameplay camera.
2. Add sleigh steering, camera follow, and gifts that inherit horizontal velocity.
3. Add roof hits, target state, scoring, the timer, and replay.
4. Playtest a second contrasting neighborhood using the same loader and generation path. After both blocks are playable, add a location picker and bounded fetching.

For location selection, start with a map pin or a named area. Personal location can be an optional shortcut later. Show a clear fallback to the bundled block if the selected area fails to load or has too few targets. Keep exact player locations out of saved scores. Leave accounts, leaderboards, procedural terrain, and a Godot port outside the first build.

## Playtest checklist

- A person familiar with the test area can recognize the street pattern at the gameplay zoom.
- A new player can distinguish pending roofs from scenery while moving and can deliberately land a gift after a few practice drops.
- Hits on a fresh roof, a delivered roof, a garage, and the ground trigger their expected outcomes. Test a narrow roof at varying frame rates.
- Streak bonuses apply once per qualifying hit. Early completion, timeout, and replay work without carrying state between rounds.
- A second fixture loads without neighborhood-specific code. A fixture with insufficient targets returns a clear fallback instead of starting an empty round.

## Optional Godot handoff

Keep the normalized neighborhood data serializable as plain JSON, including its origin, local footprints, stable IDs, heights, target flags, and attribution. Keep game tuning and scoring rules independent of the renderer. If the prototype earns a Godot build, reuse the data, fixture, and playtest cases, then rebuild rendering, input, and presentation in Godot.
