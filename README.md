# Frasers Pokedex

A simple, child-friendly Pokédex and team tracker for **Pokémon Red**.

The app is being built for Fraser and should feel like a modern companion to an active Pokémon Red playthrough rather than a generic encyclopaedia of every Pokémon game.

## Core Principles

1. **Pokémon Red only**
   - Only show the original 151 Pokémon.
   - All move learnsets, evolution information, types, stats and other gameplay information must be appropriate to Generation I / Pokémon Red.
   - Do not show later-generation mechanics, moves, abilities, forms, types, evolutions or information.
   - Where PokéAPI returns data covering multiple generations, explicitly filter it.

2. **Designed primarily for an iPad Mini**
   - This is a touch-first PWA.
   - The UI should be designed around the iPad Mini viewport, while remaining responsive on phones and desktop.
   - Avoid tiny controls, hover-dependent interactions and dense desktop-style tables.
   - Use large touch targets and readable text.
   - The app should work well in both portrait and landscape orientations.

3. **Fast and simple**
   - Fraser should be able to find a Pokémon, check its stats, see what it learns next, and manage his current team with very little navigation.
   - Important information should be visible at a glance.
   - Prefer visual cards, badges, progress indicators and sprites over dense text.

4. **Static hosting**
   - The app will be hosted using **GitHub Pages**.
   - There must be no required backend.
   - The app should work as a Progressive Web App and be installable on an iPad.
   - User-specific data such as team membership and Pokémon levels should be stored locally in the browser.

---

# Technical Constraints

## Hosting

The completed application must work when deployed to GitHub Pages.

Do not assume the application is hosted at `/`.

Routing, assets, the web app manifest and service worker must work correctly when hosted beneath a repository path such as:

```text
https://username.github.io/frasers-pokedex/
```

A single-page application is fine, but GitHub Pages routing must be handled appropriately.

## PWA

Implement the app as a proper Progressive Web App.

It should include:

- Web App Manifest
- App icons
- Apple touch icon
- Service worker
- Offline application shell
- Cached Pokémon data where practical
- Standalone display mode
- Appropriate theme/background colours
- Correct iOS/iPadOS PWA metadata

The app should remain useful after it has previously been loaded even if the device temporarily has no internet connection.

## Persistence

Use browser-local persistence for Fraser's data.

At minimum store:

```ts
interface UserPokemon {
  pokemonId: number;
  level: number;
  teamPosition?: number; // 1-6
}
```

It is acceptable to extend this structure later.

Use `localStorage` for the first version unless there is a compelling technical reason to use IndexedDB.

There is no login or cloud synchronisation requirement.

---

# Data Source

Use **PokéAPI v2** as the source of Pokémon data.

Base API:

```text
https://pokeapi.co/api/v2/
```

The app is explicitly a **Pokémon Red / Generation I** app.

Use these identifiers consistently:

```text
generation-i
red
red-blue
kanto
```

In particular:

```text
/version-group/red-blue
/generation/generation-i
/pokedex/kanto
```

The `red-blue` version group is the important filter for Pokémon Red move-learning information.

---

# Generation I Rules

This project must not accidentally behave like a modern Pokémon Pokédex.

## Pokémon

Only Pokémon #001 through #151 are in scope.

The Pokédex screen should therefore contain exactly the original Kanto Pokédex.

Do not include:

- later Pokémon
- regional forms
- Mega Evolutions
- Gigantamax forms
- alternate modern forms
- later evolutions of Generation I Pokémon

For example, the app should not suggest Crobat as an evolution of Golbat, because Crobat does not exist in Pokémon Red.

## Types

Use Generation I typing.

Do not introduce later types or type changes.

Examples:

- Fairy does not exist.
- Steel does not exist.
- Dark does not exist.

If PokéAPI exposes historical typing information, prefer the Generation I values where required.

## Abilities

Do **not** display Pokémon abilities.

Abilities did not exist in Pokémon Red.

## Stats

The prominent base stats should reflect Generation I.

Generation I has five battle stats plus HP:

- HP
- Attack
- Defence
- Speed
- Special

There is no separate Special Attack and Special Defence stat in Pokémon Red.

PokéAPI contains historical stat information in `past_stats`. Use Generation I historical values where available and present the single Generation I **Special** stat rather than presenting the later split as if it existed in Red.

Do not show:

- Special Attack
- Special Defence
- Abilities
- Natures

as active Pokémon Red mechanics.

## Moves

When reading the `moves` array from:

```text
/pokemon/{id-or-name}
```

filter `version_group_details` to:

```text
version_group.name === "red-blue"
```

For level-up moves additionally filter to:

```text
move_learn_method.name === "level-up"
```

Use:

```text
level_learned_at
```

for the level at which the move is learned.

Do not display a later-generation move simply because that Pokémon can learn it in another game.

## TM / HM Moves

The "All Moves" view should distinguish between ways the Pokémon can learn moves in Pokémon Red.

At minimum separate:

- Level Up
- TM
- HM

If PokéAPI represents TM/HM learning through the machine learn method, use the Red/Blue version details to determine the relevant machine and present the correct TM/HM label where possible.

Moves learned only in later generations must not appear.

## Evolution

Use:

```text
/pokemon-species/{id-or-name}
```

to obtain the Pokémon's `evolution_chain`, then retrieve that chain.

Display only evolution stages available in Generation I.

Evolution triggers should be written in simple language, for example:

```text
Bulbasaur → Ivysaur
Evolves at Lv. 16
```

```text
Pikachu → Raichu
Use a Thunder Stone
```

```text
Kadabra → Alakazam
Trade
```

Do not show evolution branches or evolved forms introduced after Generation I.

---

# Main App Structure

The application should have four primary areas:

1. **My Team**
2. **Pokédex**
3. **Pokémon Detail**
4. **Settings / About**

The first screen when the app opens should be **My Team**.

A persistent bottom navigation bar is recommended for iPad portrait use.

Suggested navigation:

```text
Team     Pokédex
```

Settings/About can be reached through a small secondary button rather than taking up a permanent tab if this produces a cleaner interface.

---

# My Team

Fraser can choose up to **six Pokémon** as his current party.

This is the most important part of the application.

## Team Layout

Show six clear team slots.

Each populated slot should display:

- Pokémon sprite
- Pokémon name
- current level
- type badge(s)
- next level-up move
- next evolution, where applicable

Example:

```text
┌──────────────────────────┐
│       [Pikachu]          │
│        PIKACHU           │
│        Lv. 23            │
│       ELECTRIC           │
│                          │
│ Next move: Swift Lv. 26  │
│ Evolves: Thunder Stone   │
└──────────────────────────┘
```

The actual design should be considerably more visual than this ASCII example.

## Team Management

Fraser must be able to:

- add a Pokémon to the team
- remove a Pokémon from the team
- replace a team member
- set a Pokémon's current level
- increase/decrease its level easily
- rearrange the six team slots

A Pokémon cannot occupy more than one team position.

Maximum team size is six.

## Setting Level

The level editor should be child-friendly.

Good interaction options include:

```text
[-]   Lv. 24   [+]
```

and/or tapping the level to enter a number.

Valid levels:

```text
1-100
```

Updating the level should immediately recalculate upcoming moves and evolution information.

---

# Upcoming Information

For every Pokémon in Fraser's team, calculate what is coming next.

## Next Move

Find the first Generation I level-up move where:

```text
level_learned_at > currentLevel
```

Display:

- move name
- level learned

Example:

```text
Next move
Thunder — Lv. 43
```

If multiple moves are learned at the same next level, show all of them.

If there are no remaining level-up moves:

```text
No more level-up moves
```

## Upcoming Moves

The Pokémon detail page should show a short upcoming list.

For example:

```text
UPCOMING MOVES

Lv. 26  Swift
Lv. 33  Agility
Lv. 43  Thunder
```

Only show moves learned after the Pokémon's currently stored level.

When browsing a Pokémon that is not in the team, the full move list can be shown without the "upcoming" calculation.

## Next Evolution

If the Pokémon has a Generation I evolution remaining, show it prominently.

Examples:

```text
Evolves at Lv. 16
→ Ivysaur
```

```text
Use a Thunder Stone
→ Raichu
```

```text
Trade
→ Alakazam
```

If its evolution level has already been passed, do not hide the evolution. Instead make the wording useful:

```text
Can evolve now
→ Charmeleon
```

For stone/trade evolutions there is no concept of being "over levelled", so simply show the trigger.

If the Pokémon has no further Generation I evolution:

```text
Final evolution
```

---

# Pokédex Screen

Display all 151 Pokémon.

## Default Layout

Use a responsive grid of Pokémon cards.

Each card should contain:

- Pokédex number
- sprite
- name
- type badge(s)

Example:

```text
#025
[Pikachu sprite]
Pikachu
ELECTRIC
```

The card should be large enough to be comfortably tapped on an iPad Mini.

## Search

Provide an immediately visible search box.

Search should work on:

- Pokémon name
- Pokédex number

Examples:

```text
pika
25
025
```

should all make Pikachu easy to find where appropriate.

## Filters

Provide simple optional filters for Generation I types.

For example:

```text
All
Fire
Water
Grass
Electric
Psychic
...
```

Keep filtering visually simple.

## Team Indicator

Pokémon currently in Fraser's team should have a small visual marker in the Pokédex.

For example:

```text
★ TEAM
```

or a small Poké Ball/team icon.

Do not confuse this with a generic favourites system: the six selected Pokémon **are Fraser's current team**.

---

# Pokémon Detail Screen

This is the main information screen for an individual Pokémon.

## Header

Show:

- large Pokémon sprite
- Pokédex number
- name
- Generation I type badge(s)
- current team status

If the Pokémon is not in the team:

```text
Add to Team
```

If the team already contains six Pokémon, choosing this should open a simple "replace which Pokémon?" interface.

If it is already in the team:

```text
In Team — Lv. 24
```

with controls to edit the level.

---

# Stats Display

Stats should be extremely easy to understand visually.

Display:

- HP
- Attack
- Defence
- Special
- Speed

Use horizontal bars or another immediately readable visualisation.

Example:

```text
HP       ████████████       60
Attack   ██████████████     70
Defence  █████████          45
Special  █████████████      65
Speed    ████████████████   90
```

The numeric base stat must still be visible.

Do not present modern Special Attack / Special Defence as separate Pokémon Red stats.

---

# Moves

The Pokémon detail page should have a dedicated Moves section.

Use two useful views.

## Upcoming

If the Pokémon is currently in Fraser's team and therefore has a known level, show:

```text
Upcoming
```

with moves after the current level highlighted.

## All Moves

Show every move that this Pokémon can learn in Pokémon Red.

Group them by learning method.

Example:

```text
LEVEL UP

Lv. 1   Growl
Lv. 1   Tackle
Lv. 7   Leech Seed
Lv. 13  Vine Whip
...

TM / HM

TM03   Swords Dance
TM08   Body Slam
HM01   Cut
...
```

Each move row should be tappable.

---

# Move Detail

Tapping a move should open a compact detail view.

Show Pokémon Red relevant information such as:

- Move name
- Type
- Power
- Accuracy
- PP
- relevant effect/description

Example:

```text
THUNDERBOLT

Electric
Power      95
Accuracy   100
PP         15
```

Use Generation I move values where PokéAPI exposes historical `past_values`.

Do not silently display a move's modern power, PP, typing or behaviour if it differed in Pokémon Red.

Avoid displaying modern mechanics that do not apply to Generation I.

---

# Evolution Display

The Pokémon detail screen should include a visual evolution chain.

Example:

```text
Bulbasaur
   ↓ Lv. 16
Ivysaur
   ↓ Lv. 32
Venusaur
```

or:

```text
Pikachu
   ↓ Thunder Stone
Raichu
```

Sprites should be used for each stage.

The currently viewed Pokémon should be visually highlighted.

Only show Generation I stages.

---

# Suggested Data Layer

Do not scatter raw PokéAPI calls throughout UI components.

Create a small data/service layer responsible for converting PokéAPI data into Pokémon Red-specific domain objects.

For example:

```ts
interface RedPokemon {
  id: number;
  name: string;
  sprite: string;
  types: string[];

  stats: {
    hp: number;
    attack: number;
    defence: number;
    special: number;
    speed: number;
  };

  levelUpMoves: RedLearnedMove[];
  machineMoves: RedLearnedMove[];
  evolution?: RedEvolution;
}

interface RedLearnedMove {
  id?: number;
  name: string;
  method: "level-up" | "machine";
  level?: number;
  machine?: string;
}

interface RedEvolution {
  fromPokemonId: number;
  toPokemonId: number;
  trigger: "level-up" | "item" | "trade" | string;
  minLevel?: number;
  item?: string;
}
```

The important design principle is:

> UI components should consume already-filtered Pokémon Red data rather than repeatedly reasoning about generations themselves.

---

# Data Fetching and Caching

PokéAPI should not need to be hammered every time the application starts.

A sensible approach is:

1. Fetch the Kanto Pokédex.
2. Fetch/cache details for the original 151 Pokémon.
3. Fetch species/evolution data when needed or pre-cache it.
4. Cache move detail records.
5. Persist useful API responses locally and/or allow the service worker to cache them.

Because the scope is permanently limited to 151 Pokémon and Pokémon Red data changes extremely rarely, it is reasonable to pre-generate or cache a normalised Generation I dataset as part of the application build if that makes the PWA faster and more reliable.

If doing this, PokéAPI remains the canonical source data.

---

# Visual Direction

The app is for a child actively playing Pokémon Red, but it should not look babyish.

Aim for:

- bold, clean Pokédex-inspired interface
- strong visual hierarchy
- Pokémon sprites as the focus
- chunky cards
- clear type badges
- rounded touch controls
- high contrast
- very limited text on overview screens

A restrained Game Boy / Pokémon Red influence is welcome, but usability is more important than faithfully recreating the original game's UI.

Do not make the entire interface look like an old monochrome Game Boy screen.

A modern Pokédex with small retro touches is preferable.

---

# iPad Mini UX Requirements

Treat iPad Mini as the primary design target.

Requirements:

- no required hover interactions
- tap targets should generally be at least ~44px
- layouts should work in portrait and landscape
- content must not require horizontal scrolling
- respect iOS safe-area insets
- keep primary navigation reachable
- modals/sheets must fit within the viewport
- avoid tiny tables
- avoid desktop-only sidebars as the primary navigation pattern
- prevent accidental zoom caused by undersized form text on iOS
- inputs should therefore use an iOS-safe readable font size

Test at representative iPad Mini logical viewport sizes rather than only desktop browser widths.

---

# Accessibility

At minimum:

- sufficient colour contrast
- do not encode Pokémon type or state by colour alone
- visible focus states
- meaningful button labels
- semantic headings
- alt text or appropriately hidden decorative imagery
- keyboard accessibility where possible
- touch targets large enough for comfortable use

---

# Suggested Component Structure

The exact implementation is flexible, but a structure similar to this would be sensible:

```text
App
├── Navigation
├── TeamPage
│   ├── TeamGrid
│   └── TeamPokemonCard
├── PokedexPage
│   ├── PokemonSearch
│   ├── TypeFilters
│   ├── PokemonGrid
│   └── PokemonCard
├── PokemonPage
│   ├── PokemonHeader
│   ├── TeamControls
│   ├── StatsPanel
│   ├── UpcomingPanel
│   ├── EvolutionChain
│   └── MoveList
├── MoveDetail
└── SettingsPage
```

Supporting modules:

```text
services/
  pokeapi
  redPokemonAdapter

storage/
  teamStorage

utils/
  generationOne
  evolution
  moves
```

---

# Suggested Routes

For example:

```text
/
 /pokedex
 /pokemon/25
 /move/thunderbolt
 /settings
```

If conventional client-side routes create problems with GitHub Pages, use hash routing or provide another robust GitHub Pages-compatible solution.

The user should be able to refresh a page without ending up on a GitHub Pages 404.

---

# MVP Requirements

The first usable release is complete when all of the following work.

## Pokédex

- [ ] Shows exactly Pokémon #001-#151.
- [ ] Search by name.
- [ ] Search by Pokédex number.
- [ ] Filter by type.
- [ ] Tap a Pokémon to open its details.

## Pokémon Detail

- [ ] Shows sprite.
- [ ] Shows Generation I type(s).
- [ ] Shows HP, Attack, Defence, Special and Speed.
- [ ] Shows Generation I level-up moves.
- [ ] Shows Pokémon Red TM/HM moves.
- [ ] Shows evolution chain.
- [ ] Shows evolution trigger.
- [ ] Move details can be viewed.

## Team

- [ ] Add Pokémon to team.
- [ ] Maximum of six.
- [ ] Remove Pokémon.
- [ ] Replace a team member.
- [ ] Reorder team members.
- [ ] Store current level for each team member.
- [ ] Level persists between sessions.
- [ ] Team persists between sessions.
- [ ] Shows next level-up move.
- [ ] Shows subsequent upcoming moves.
- [ ] Shows next evolution.

## PWA

- [ ] Installable from Safari on iPadOS.
- [ ] Correct app name: **Frasers Pokedex**.
- [ ] Launches in standalone mode.
- [ ] App shell works offline after first load.
- [ ] Team data remains available offline.
- [ ] Works correctly when hosted under a GitHub Pages repository path.

## UX

- [ ] Designed and tested for iPad Mini.
- [ ] Works in portrait.
- [ ] Works in landscape.
- [ ] No hover-only interactions.
- [ ] Large touch targets.
- [ ] No horizontal scrolling.

---

# Validation Examples

Use known Pokémon to validate the Generation I filtering.

The agent should write automated tests around at least some representative examples.

## Bulbasaur

Verify that:

- it is #001
- its Red/Blue level-up learnset is used
- Ivysaur and Venusaur appear in its evolution chain
- later-generation mechanics do not appear

## Pikachu

Verify that:

- it is #025
- it is Electric type
- its Red/Blue level-up move levels are used
- Raichu evolution is shown as requiring a Thunder Stone
- no later evolution/form is shown

## Kadabra

Verify that:

- Alakazam evolution is shown as a trade evolution

## Golbat

Verify that:

- it is treated as the final evolution in Pokémon Red
- Crobat is **not** shown

## Eevee

Verify that:

- only the Generation I evolution options are displayed:
  - Vaporeon
  - Jolteon
  - Flareon
- Espeon, Umbreon, Leafeon, Glaceon and Sylveon are not displayed

These tests are important because they expose accidental use of unfiltered modern PokéAPI data.

---

# Out of Scope for the First Version

Do not add these unless explicitly requested later:

- Pokémon Gold/Silver or other generations
- cloud accounts
- user login
- multiplayer
- battle simulator
- IV/EV calculator
- breeding
- natures
- abilities
- held items
- shiny hunting
- Pokédex completion tracking
- encounter/location guide
- team optimisation
- competitive rankings

The first version should do the core Pokémon Red companion job extremely well rather than becoming a general Pokémon database.

---

# Future Extension

The architecture should make it possible to support another game later, but do **not** generalise the user interface around this yet.

A future version might introduce a selected game/version:

```ts
gameVersion = "red"
```

and later support:

```text
blue
yellow
gold
silver
...
```

For now, hard-coding the application's product behaviour around Pokémon Red is acceptable and preferable to premature complexity.

---

# Product Definition

The simplest definition of the app is:

> **Frasers Pokedex is an iPad-first Pokémon Red companion that shows Fraser every original Pokémon, lets him maintain his current six-Pokémon team and their levels, and immediately tells him their stats, moves and what happens next.**

When implementation decisions are ambiguous, favour this purpose over adding more features.
