# Requirements Document

## Introduction

This document specifies requirements for a custom DnD experience builder - a React-based frontend application that allows users to configure custom tabletop RPG experiences and enables players to use those configurations. The system operates entirely in the browser with no external API dependencies.

## Glossary

- **User**: The person who configures and designs the custom DnD experience
- **Player**: The person who uses the configured DnD experience to play
- **Character**: A Player's in-game persona with stats, skills, and equipment
- **Main_Skill**: A foundational skill identified by a 3-letter code with a level and points (e.g., STR, WIS, CON)
- **Stat**: A derived numeric value calculated from Main_Skills using User-defined formulas (e.g., health, mana, speed)
- **Speciality_Skill**: A skill similar to Main_Skill but with an additional bonus calculated from a User-defined formula
- **Combat_Skill**: A skill used in combat with configurable dice rolls and bonuses (e.g., melee, ranged, evasion)
- **Material**: A substance that provides bonuses or penalties to skills and has a monetary value
- **Material_Level**: A tier within a Material that scales bonuses and value
- **Material_Category**: A User-defined grouping of related Materials
- **Item**: An object with description, optional Material, optional Equipment_Slot, and category
- **Equipment_Slot**: A designated place on a Character where Items can be equipped (e.g., helmet, main hand)
- **Inventory**: Everything a Character has built, and which of those things each Equipment_Slot holds
- **Backpack**: What a Character has built and is **not** wearing — derived from the Inventory, never stored (TICKET-INV-06)
- **Race**: A Character lineage that provides bonuses or penalties to Main_Skills
- **Focus_Stat**: A Main_Skill or Speciality_Skill that a Character specializes in, receiving bonus levels
- **Currency_Tier**: A level in the monetary system with conversion rates between tiers
- **Configuration**: The complete User-defined ruleset for the DnD experience
- **Formula**: A User-defined mathematical expression used to calculate derived values

## Requirements

### Requirement 1: User Configuration Management

**User Story:** As a User, I want to create and manage custom DnD configurations, so that I can design unique game experiences.

#### Acceptance Criteria

1. THE Application SHALL provide a configuration creation interface
2. THE Application SHALL store configurations in browser local storage
3. WHEN a User creates a configuration, THE Application SHALL initialize empty skill, material, item, race, and currency systems
4. THE Application SHALL allow Users to export configurations as JSON files
5. THE Application SHALL allow Users to import configurations from JSON files
6. THE Application SHALL prevent data loss by validating imported configurations before applying them

> **Decision (2026-07-30), superseded in part (2026-08-25):** the Application holds **one**
> configuration at a time. The plural in this requirement referred to exported JSON files, not to an
> in-app configuration picker — keeping several rulesets around was done by exporting and
> re-importing (criteria 4 and 5). See
> [overview.md](./overview.md#spec-decisions-answered-2026-07-30).
>
> **What changed:**
> [TICKET-RUL-01](../v3.0_backend/tickets/TICKET-RUL-01-ruleset-records.md) gave an **Account**
> many named Rulesets on the server (v3 Req 33), so the plural now means what it says — for an
> Account. **This browser still holds exactly one**, in `dnd_builder_config`, and that half of the
> decision is deliberately kept rather than left behind: it is what makes local mode identical to
> v2.0 for a visitor who never signs in
> ([D6](../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
> The two homes are shown side by side at `/rulesets` and never merged.

### Requirement 2: Main Skills Configuration

**User Story:** As a User, I want to define custom main skills, so that I can create the foundational building blocks for my game system.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Main_Skills with a 3-letter code identifier
2. THE Application SHALL enforce unique 3-letter codes for each Main_Skill
3. THE Application SHALL allow Users to set a maximum level for each Main_Skill
4. THE Application SHALL allow Users to define point allocation rules for Main_Skills
5. THE Application SHALL allow Users to delete Main_Skills that are not referenced by other system components
6. WHEN a Main_Skill is referenced by other components, THE Application SHALL prevent deletion and display dependent components

### Requirement 3: Stats Configuration and Derivation

**User Story:** As a User, I want to define stats derived from main skills using custom formulas, so that I can create dynamic character attributes.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Stats with custom formulas
2. THE Application SHALL support formula syntax that references Main_Skill codes
3. THE Application SHALL validate formulas for syntax errors before saving
4. THE Application SHALL calculate Stat maximum values using the defined formulas
5. THE Application SHALL allow Players to track current Stat values separately from maximum values
6. WHEN Main_Skill values change, THE Application SHALL recalculate dependent Stat maximum values

### Requirement 4: Speciality Skills Configuration

**User Story:** As a User, I want to define speciality skills with bonus formulas, so that I can create advanced skill mechanics.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Speciality_Skills with 3-letter codes
2. THE Application SHALL allow Users to define a base level system for Speciality_Skills
3. THE Application SHALL allow Users to define bonus formulas that reference Main_Skills
4. THE Application SHALL calculate total Speciality_Skill values as base level plus formula bonus
5. THE Application SHALL validate Speciality_Skill formulas before saving

### Requirement 5: Combat Skills Configuration

**User Story:** As a User, I want to define combat skills with custom dice rolls and bonuses, so that I can create varied combat mechanics.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Combat_Skills with 3-letter codes
2. THE Application SHALL allow Users to configure multiple dice types for each Combat_Skill (d4, d6, d8, d10, d12, d20)
3. THE Application SHALL allow Users to specify quantity for each die type
4. THE Application SHALL allow Users to define bonus formulas that reference Main_Skills and Speciality_Skills
5. WHEN a Player uses a Combat_Skill, THE Application SHALL simulate dice rolls and add calculated bonuses
6. THE Application SHALL display the breakdown of dice results and bonuses for each roll

### Requirement 6: Materials System Configuration

**User Story:** As a User, I want to define materials with bonuses and value, so that I can create meaningful item crafting mechanics.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Materials with names and descriptions
2. THE Application SHALL allow Users to assign Materials to Material_Categories
3. THE Application SHALL allow Users to create Material_Categories
4. THE Application SHALL allow Users to define multiple Material_Levels for each Material
5. THE Application SHALL allow Users to specify skill bonuses and penalties for each Material_Level
6. THE Application SHALL allow Users to set monetary values for each Material_Level
7. THE Application SHALL support bonuses and penalties to Main_Skills, Speciality_Skills, and Combat_Skills

### Requirement 7: Items System Configuration

**User Story:** As a User, I want to define items with materials and equipment slots, so that I can create a comprehensive equipment system.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Items with names and descriptions
2. THE Application SHALL allow Users to assign an optional Material to each Item
3. THE Application SHALL allow Users to assign an optional Equipment_Slot type to each Item
4. THE Application SHALL allow Users to categorize Items with User-defined categories
5. THE Application SHALL allow Users to define Equipment_Slot types (helmet, shoes, main hand, off hand, etc.)
6. WHEN an Item has a Material, THE Application SHALL inherit the Material's bonuses

> **Decision (2026-07-30):** item categories (criterion 4) are free text on the Item, not a
> configured entity. A category exists as long as at least one Item references it; a category with
> no Items assigned is ignored. See
> [overview.md](./overview.md#spec-decisions-answered-2026-07-30).

### Requirement 8: Character Race Configuration

**User Story:** As a User, I want to define character races with skill modifiers, so that I can create diverse character options.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Races with names and descriptions
2. THE Application SHALL allow Users to define Main_Skill bonuses and penalties for each Race
3. THE Application SHALL support multiple Races per Character
4. WHEN a Character has multiple Races, THE Application SHALL combine bonuses additively
5. THE Application SHALL display the total racial modifiers on the Character sheet

### Requirement 9: Focus Stats Configuration — **RETIRED (TICKET-ARC-03, 2026-08-16)**

**Superseded by Concept 03 · Archetype.** Nothing in `src/` implements this requirement any more,
and the citations that claimed it were removed with the code. The focus stat was a **flat adder on
one stat**, which the source spreadsheet does not do; an Archetype instead tags *every* stat
`main`/`sub`/`non` and that tag selects a column of the `point_buy` curve, so specialisation changes
the exchange rate between points spent and stats gained rather than granting a bonus.

Kept here rather than deleted so the numbering of the surrounding requirements stays stable and a
reader who finds a stale citation can see why. **Do not re-implement.** If a flat-bonus mechanic is
ever wanted back it returns as an Archetype `starting_bonus` field — additive, not a revival of
`Configuration.focusStatBonusLevel` / `Character.focusStatCode`, both of which an import now refuses
by name.

The original criteria, for the record:

1. ~~THE Application SHALL allow Users to configure focus stat bonus levels~~
2. ~~THE Application SHALL allow Characters to select one Main_Skill or Speciality_Skill as their Focus_Stat~~
3. ~~WHEN a Character selects a Focus_Stat, THE Application SHALL apply the configured bonus level~~
4. ~~THE Application SHALL limit each Character to one Focus_Stat~~

### Requirement 10: Currency System Configuration

**User Story:** As a User, I want to define a multi-tier currency system, so that I can create realistic economies.

#### Acceptance Criteria

1. THE Application SHALL allow Users to create Currency_Tiers with names
2. THE Application SHALL allow Users to define conversion rates between Currency_Tiers
3. THE Application SHALL allow Users to order Currency_Tiers from lowest to highest value
4. THE Application SHALL display Item and Material values in the appropriate Currency_Tiers
5. THE Application SHALL convert between Currency_Tiers using the defined conversion rates

### Requirement 11: Character Creation

**User Story:** As a Player, I want to create characters using the configured system, so that I can participate in the game.

#### Acceptance Criteria

1. THE Application SHALL allow Players to create Characters with names
2. ~~THE Application SHALL allow Players to select one or more Races for their Character~~ — **AMENDED (TICKET-RACE-04)**: THE Application SHALL require Players to select **exactly `const.race_count` Races** for their Character, the same Race being a legal choice in more than one slot. The count is per-Configuration and defaults to 2 (the source sheet's two parent slots); a Configuration that defines no Races requires none, which is where this criterion's original lower bound survives. "One or more" was already only approximately true — TICKET-RACE-02 bounded it at two and left zero legal — and the v4.0 ticket-review ruling of 2026-08-29 (*"as many races as the ruleset says"*) makes the number the ruleset's rather than the app's
3. THE Application SHALL allow Players to allocate points to Main_Skills according to User-defined rules
4. ~~THE Application SHALL allow Players to select a Focus_Stat~~ — **RETIRED (TICKET-ARC-03)**, and replaced by the wizard's archetype step; see Requirement 9. **Still retired after TICKET-SKL-05**, which added a *focus skill* step to the same wizard: that is the new workbook's own mechanic — three slots, each multiplying a skill's growth, duplicates stacking (v4 systems/06) — and not this criterion's one flat bonus on one Focus_Stat. The word is shared; nothing else is
5. THE Application SHALL calculate all derived Stats, Speciality_Skills, and Combat_Skills automatically
6. THE Application SHALL initialize an empty Inventory with configured Equipment_Slots

### Requirement 12: Character Inventory Management

**User Story:** As a Player, I want to manage my character's inventory, so that I can equip items and track possessions.

#### Acceptance Criteria

1. THE Application SHALL display all Equipment_Slots for a Character
2. THE Application SHALL allow Players to assign Items to Equipment_Slots
3. WHEN an Item is assigned to an Equipment_Slot, THE Application SHALL verify the Item's Equipment_Slot type matches
4. THE Application SHALL hold Items without Equipment_Slot types in the Backpack
5. THE Application SHALL allow Players to move Items between Equipment_Slots and the Backpack
6. THE Application SHALL allow Players to remove Items from Inventory

> **Amended by TICKET-INV-06 (2026-08-29).** 12.4 and 12.5 read *miscellaneous inventory slots* and
> named a second stored list; there is none. The **Backpack is derived** — everything the Character
> has built and is not wearing — so an Item with no Equipment_Slot type is in it by never being
> equippable, and "moving between" is equipping and unequipping rather than a transfer. The
> behaviour these two criteria ask for is unchanged; the storage they implied is not what the app
> has, and a criterion describing storage nothing does would mislead whoever read it next.

### Requirement 13: Equipment Bonus Calculation

**User Story:** As a Player, I want equipped items to affect my character's stats, so that equipment choices matter.

#### Acceptance Criteria

1. WHEN an Item is equipped, THE Application SHALL apply the Item's Material bonuses to the Character
2. THE Application SHALL combine bonuses from all equipped Items additively
3. THE Application SHALL recalculate Main_Skills, Speciality_Skills, and Combat_Skills when equipment changes
4. THE Application SHALL display equipment bonuses separately from base values on the Character sheet
5. WHEN an Item is unequipped, THE Application SHALL remove its bonuses from the Character

### Requirement 14: Character Stat Manipulation

**User Story:** As a Player, I want to track current stat values during gameplay, so that I can manage resources like health and mana.

#### Acceptance Criteria

1. THE Application SHALL display both current and maximum values for all Stats
2. THE Application SHALL allow Players to modify current Stat values
3. THE Application SHALL prevent current Stat values from exceeding maximum values
4. THE Application SHALL allow current Stat values to be negative if gameplay requires it
5. THE Application SHALL persist current Stat values with the Character

### Requirement 15: Combat Skill Rolling — **RETIRED (TICKET-ROLL-09, 2026-09-05)**

**Superseded by [v4.1 D2 · Dice are physical](../v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app).**
Nothing in `src/` resolves a roll any more, and the citations that claimed this requirement were
removed with the code. The User's own words are the reason: *"Don't have the ability to roll in game,
that's a physical action."* The app derives **which dice and how many** — that half is Concept 07's
dice ladder and it is untouched — and the sheet shows them so a Player picks them up off the table.

The trust argument that justified resolving a roll on the server (TICKET-ROLL-07) was a good one — a
client-rolled die is a die the table cannot verify — and it evaporates when the die is plastic and
everybody at the table can see it land.

Kept here rather than deleted so the numbering of the surrounding requirements stays stable and a
reader who finds a stale citation can see why. **Do not re-implement.** A *roll log* — announcing
*"Alice rolled Melee"* at the table without a result — is a different feature and would be a new
requirement, not a revival of this one.

The original criteria, for the record:

1. ~~THE Application SHALL provide a roll interface for each Combat_Skill~~
2. ~~WHEN a Player initiates a roll, THE Application SHALL simulate all configured dice~~
3. ~~THE Application SHALL calculate and add the bonus from the Combat_Skill formula~~
4. ~~THE Application SHALL display individual die results, bonus value, and total result~~
5. ~~THE Application SHALL maintain a roll history for the current session~~

### Requirement 16: Formula Engine

**User Story:** As a User, I want a robust formula system, so that I can create complex game mechanics.

#### Acceptance Criteria

1. THE Application SHALL support basic arithmetic operators (+, -, *, /, parentheses)
2. THE Application SHALL support referencing Main_Skills by their 3-letter codes in formulas
3. THE Application SHALL support referencing Speciality_Skills by their 3-letter codes in formulas
4. THE Application SHALL validate formula syntax and display clear error messages
5. THE Application SHALL prevent circular dependencies in formulas
6. WHEN a formula references an undefined skill code, THE Application SHALL display an error

### Requirement 17: Data Persistence

**User Story:** As a User and Player, I want my data to persist between sessions, so that I don't lose my work.

#### Acceptance Criteria

1. THE Application SHALL save all Configuration changes to browser local storage automatically
2. THE Application SHALL save all Character changes to browser local storage automatically
3. WHEN the Application loads, THE Application SHALL restore the last used Configuration
4. THE Application SHALL restore all saved Characters on load
5. THE Application SHALL handle local storage quota errors gracefully

### Requirement 18: Configuration Validation

**User Story:** As a User, I want the system to validate my configuration, so that I can identify issues before players use it.

#### Acceptance Criteria

1. THE Application SHALL validate that all formula references point to existing skills
2. THE Application SHALL detect circular dependencies in formulas
3. THE Application SHALL validate that Equipment_Slot types referenced by Items exist
4. THE Application SHALL validate that Material_Categories referenced by Materials exist
5. THE Application SHALL display a validation report with all detected issues
6. THE Application SHALL allow Users to view validation status at any time

### Requirement 19: User Interface Modes

**User Story:** As a User and Player, I want distinct configuration and play modes, so that the interface matches my current task.

#### Acceptance Criteria

1. THE Application SHALL provide a configuration mode for Users
2. THE Application SHALL provide a play mode for Players
3. THE Application SHALL allow switching between configuration and play modes
4. WHEN in configuration mode **with a Configuration open**, THE Application SHALL display all
   configuration tools; WHEN no Configuration is open, THE Application SHALL display only the tools
   that function without one
5. WHEN in play mode, THE Application SHALL display character management and gameplay tools
6. THE Application SHALL prevent Players from modifying Configuration in play mode

> **19.4 amended 2026-09-02 by [TICKET-NAV-03](../v4.1_feedback/tickets/TICKET-NAV-03-nested-navigation.md)
> ([v4.1 D5](../v4.1_feedback/overview.md#d5--navigation-is-nested-and-the-landing-page-is-bare-user)).**
> It previously read *"WHEN in configuration mode, THE Application SHALL display all configuration
> tools"*, unconditionally. Fourteen of the sixteen configuration sections cannot function without a
> Configuration and each answers with the no-configuration notice, so offering them from a cold start
> displayed fourteen tools that were not tools yet. The requirement is narrowed rather than the code
> left disagreeing with it: which tools function without one is the code's answer (`appNav.ts`), and
> today that is the ruleset list and the dashboard.

### Requirement 20: No Hardcoded Data

**User Story:** As a User, I want complete control over all game data, so that I can create truly custom experiences.

#### Acceptance Criteria

1. THE Application SHALL NOT include any predefined Main_Skills
2. THE Application SHALL NOT include any predefined Stats
3. THE Application SHALL NOT include any predefined Materials
4. THE Application SHALL NOT include any predefined Items
5. THE Application SHALL NOT include any predefined Races
6. THE Application SHALL NOT include any predefined Currency_Tiers
7. WHEN a new Configuration is created, THE Application SHALL start with **the content systems
   enumerated in 20.1–20.6** empty, requiring User input; THE Application MAY seed the **dials the
   engine itself reads** — the constants and curves consumed by a calculator rather than by a User
   formula — at documented default values

> **20.7 amended 2026-09-07 by [TICKET-CORE-01](../v4.2_core_dials/tickets/TICKET-CORE-01-the-engines-dials-are-a-named-set.md)
> ([v4.2 D5](../v4.2_core_dials/overview.md#d5--requirement-207-is-amended-and-a-new-requirement-23-is-minted)).**
> It previously read *"WHEN a new Configuration is created, THE Application SHALL start with empty
> systems requiring User input"*, unconditionally — and the app had already failed that sentence
> since TICKET-CST-01 and TICKET-CRV-03, which seeded six constants and curves with no amendment
> note written. The distinction the requirement did not draw is the one 20.1–20.6 make for it:
> those six enumerate **content** — Main_Skills, Stats, Materials, Items, Races, Currency_Tiers —
> and constants and curves are not among them. No content is seeded, and none ever will be. What is
> seeded is the handful of numbers TypeScript reads *by name*
> ([`src/shared/engine/coreDials.ts`](../../src/shared/engine/coreDials.ts)), where an unset dial is
> not User freedom but a calculator falling back to a number nobody chose, invisibly. The two focus
> dials stay unseeded, because their reader can tell *unset* from *set* and unset is a real answer.

### Requirement 21: Component Library Architecture

**User Story:** As a Developer, I want a clear separation between base UI components and feature components, so that the application maintains consistent styling and reusable components.

#### Acceptance Criteria

1. THE Application SHALL provide a component library containing all base UI components (inputs, buttons, selects, textareas, checkboxes, etc.)
2. THE base components SHALL encapsulate all intrinsic styling (colors, borders, padding, typography, hover states, focus states)
3. THE base components SHALL NOT include positioning styles (margin, flex properties, grid properties, absolute/relative positioning)
4. THE feature components SHALL use base components from the component library exclusively
5. THE feature components SHALL handle all layout and positioning concerns (flexbox, grid, margins, spacing)
6. THE base components SHALL accept className props to allow feature components to add positioning styles when needed
7. THE Application SHALL maintain visual consistency by centralizing all base component styling in the component library

### Requirement 22: Medieval Visual Theme

**User Story:** As a User and Player, I want the application to have a medieval aesthetic, so that it feels appropriate for a tabletop RPG experience.

#### Acceptance Criteria

1. THE Application SHALL use a medieval-inspired visual theme throughout the interface
2. THE visual design SHALL evoke a medieval aesthetic without requiring highly detailed ornamentation
3. THE Application SHALL avoid modern UI patterns that break immersion (e.g., overly flat design, neon colors, modern sans-serif fonts as primary typography)
4. THE Application SHALL use design elements that suggest a fantasy/medieval context (e.g., parchment-like backgrounds, serif or medieval-style fonts, earthy color palettes, subtle textures)
5. THE medieval theme SHALL remain subtle enough to not interfere with usability and readability
6. THE Application SHALL maintain accessibility standards while applying the medieval theme

### Requirement 23: Core Dials — The Numbers The Engine Reads By Name

*Minted 2026-09-08 by
[TICKET-CORE-02](../v4.2_core_dials/tickets/TICKET-CORE-02-a-core-dial-cannot-be-deleted.md)
([v4.2 D5](../v4.2_core_dials/overview.md#d5--requirement-207-is-amended-and-a-new-requirement-23-is-minted)).
The first new numbered requirement since the foundation, taking the free slot before v3's block at
30. It belongs in this file rather than v3's because it is a rule about the Configuration document,
not about the server.*

*Amended 2026-09-08 by
[TICKET-SKL-06](../v4.2_core_dials/tickets/TICKET-SKL-06-skills-state-their-own-dials.md): **23.4 is
split**, because the original sentence and 23.3 could not both be honoured. A dial 23.3 leaves
unseeded starts absent, and refusing its removal would have meant a User who once set a focus weight
could never turn focus off again — the rule 23.3 exists to protect, defeated by 23.4. 23.4 now binds
the seeded dials and **23.4a** states what may happen to the others; 23.5's rename refusal is
unchanged and binds all of them.*

*Amended 2026-09-08 by
[TICKET-RES-06](../v4.2_core_dials/tickets/TICKET-RES-06-progression-and-a-real-xp-curve.md):
**23.8b is split**. It had listed a Curve's three lookup settings among the things that are the
User's to change and merely unreachable;
[v4.2 D8](../v4.2_core_dials/overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered)
decided they are not the User's to change at all, so they move to a new **23.8c** that requires them
to be **shown and not offered**. The other half — display name, description, unit — is unchanged and
is still an unmet surface.*

**User Story:** As a User, I want the dials the engine reads to be impossible to delete or rename by
accident, so that my ruleset cannot quietly start computing with numbers I never chose.

A **Core_Dial** is a Constant or a Curve that a *calculator* reaches **by name from application
code** — rather than one a User reaches by writing `const.x` or `curve.x(n)` in a formula. The set is
declared in [`src/shared/engine/coreDials.ts`](../../src/shared/engine/coreDials.ts) and is the
app's own answer to *which*; a constant only a User formula reads is **not** one (`apt_value` is the
case that proves the rule).

#### Acceptance Criteria

1. THE Application MAY seed **Constants** and **Curves** at documented default values when a
   Configuration is created, and SHALL seed every Core_Dial whose reader carries a fallback
2. THE Application SHALL NOT seed any of the content systems Requirement 20.1-20.6 enumerates —
   Main_Skills, Stats, Materials, Items, Races, Currency_Tiers — under this requirement or any
   other
3. WHERE a Core_Dial's reader can distinguish *unset* from *set*, THE Application SHALL leave it
   unseeded, because an unstated value is a meaningful answer for it
4. WHEN a User attempts to delete a **seeded** Core_Dial, THE Application SHALL refuse, naming the
   dial, and SHALL NOT delete it

   - **4a.** WHERE a Core_Dial is one 23.3 leaves unseeded, THE Application SHALL allow the User to
     **un-state** it, returning the Configuration to the state a fresh one is in, and SHALL remove
     the entry rather than writing a neutral value in its place. Un-stating one is a Constant
     deletion, so Requirement 2.6's referenced-entity guard binds it: a Formula naming the Core_Dial
     refuses the removal rather than being left with an undefined reference
5. WHEN a User attempts to rename a Core_Dial, THE Application SHALL refuse, naming the dial, and
   SHALL NOT rename it — a rename is not followed into the reader. This applies to **every**
   Core_Dial, 23.4a's included: un-stating one is an answer, while renaming one leaves a value in the
   document under a name nothing reads
6. WHERE a Core_Dial is a Curve whose columns are named by another entity's stored values, THE
   Application SHALL refuse the deletion of any such column, naming it; further columns SHALL stay
   deletable
7. THE refusals in 23.4, 23.5 and 23.6 SHALL offer **no override** — unlike the referenced-entity
   guard of Requirement 2.6, which is knowingly overridable because it shows the User what they
   would break
8. THE Application SHALL keep a Core_Dial's **value** editable from the panel that governs it — it
   is the entry that is protected, not the number

   - **8a.** WHERE a Core_Dial is a Curve, THE Application SHALL keep its rows, its columns beyond
     the ones 23.6 protects, and its generators editable from the embedded grid on the panel that
     governs it (TICKET-STAT-06)
   - **8b.** THE Application SHALL treat a Core_Dial's display name, description and unit as the
     User's to change, and they are today changeable **only by import**: 23.4's protection took the
     entries off the Constants and Curves panels, and the dedicated surfaces edit the value and the
     table alone. **(Unmet as a surface — stated so the gap is a decision rather than a claim.)**
     Un-stating a dial under 23.4a therefore discards the User's words for it, and re-stating it
     rebuilds them from the seed
   - **8c.** WHERE a Core_Dial is a Curve, THE Application SHALL **state** its three lookup settings
     (`interpolation`, `outOfRange`, `lookupDirection`) on the panel that governs it and SHALL NOT
     offer them for editing there — they are the engine's reading of that table rather than the
     User's tuning of it, and a Curve read `reverse` and extrapolated is a Curve whose other settings
     stop it deriving at all. They stay changeable only by import
     ([v4.2 D8](../v4.2_core_dials/overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered),
     TICKET-RES-06)
9. WHEN a Configuration is read from any home — a JSON file, browser storage, or an account — THE
   Application SHALL add every seeded Core_Dial the document does not state, at its seed value, and
   SHALL leave every Core_Dial the document does state exactly as it is
10. WHERE a stated Core_Dial holds a value its reader cannot use, THE Application SHALL report it
    through configuration validation and SHALL NOT overwrite it
11. THE Application SHALL enforce 23.4, 23.4a, 23.5 and 23.6 in **one** implementation that both the
    browser and the server call, so that a refusal cannot be routed around by writing the document
    directly — and so that the **permission** in 23.4a comes out of the same place as the refusals,
    a browser that un-states a dial and a server that rejects the save being the split this
    requirement exists to prevent
12. THE Application SHALL write, retune and un-state a Core_Dial through **one** action, so that a
    dial the User may not create by hand cannot be created, deleted or renamed by an ordinary
    Constant edit
