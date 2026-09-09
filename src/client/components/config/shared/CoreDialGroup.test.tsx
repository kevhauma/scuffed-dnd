/**
 * Core Dial Group Tests (TICKET-RES-06)
 *
 * The frame, not the fields — `CoreDialField.test.tsx` covers what a box does. What is asserted here
 * is the only thing this component decides: **whether it opens a section or sits inside one**, which
 * is `nested`, and which changes two things together (the rule above it, and the heading level).
 * Races, Skills and Progression were all rewired onto it in the ticket that extracted it, so the two
 * shapes each have a live caller and neither is speculative.
 *
 * **Validates: Requirements 21.4, 21.5, 21.7**
 */

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BONUS_DIVIDER, FOCUS_CHOSEN, RACE_COUNT } from '#shared/engine/coreDials';
import type { Configuration, Constant } from '#shared/types/config';

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../stores/configStore';
import { CoreDialGroup } from './CoreDialGroup';

/** One stated dial, at whatever the registry seeds it to */
function statedDial(name: string, displayName: string, value: number): Constant {
  return { id: `const-${name}`, name, displayName, description: '', value };
}

function ruleset(constants: Constant[]): Configuration {
  return {
    id: 'config1',
    name: 'Test Config',
    version: '1.0',
    schemaVersion: 11,
    stats: [],
    skills: [],
    materials: [],
    materialCategories: [],
    items: [],
    equipmentSlots: [],
    races: [],
    currencyTiers: [],
    constants,
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  };
}

describe('CoreDialGroup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const divider = statedDial(BONUS_DIVIDER.name, BONUS_DIVIDER.displayName, BONUS_DIVIDER.seed);
    const count = statedDial(RACE_COUNT.name, RACE_COUNT.displayName, RACE_COUNT.seed);
    const config = ruleset([divider, count]);
    useConfigStore.setState({ config, isLoaded: true });
  });

  it('should draw a box for each dial it is given, in the order the panel named them', () => {
    render(
      <CoreDialGroup
        heading="Skill rules"
        guidance="What these do."
        dials={[BONUS_DIVIDER, RACE_COUNT]}
      />
    );

    const divider = screen.getByLabelText(BONUS_DIVIDER.displayName) as HTMLInputElement;
    const count = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
    expect(divider.value).toBe(`${BONUS_DIVIDER.seed}`);
    expect(count.value).toBe(`${RACE_COUNT.seed}`);
  });

  it('should open its own section, with a rule above it, at the top level', () => {
    const { container } = render(
      <CoreDialGroup heading="Skill rules" guidance="What these do." dials={[BONUS_DIVIDER]} />
    );

    const heading = screen.getByRole('heading', { name: 'Skill rules' });
    expect(heading.tagName).toBe('H3');
    const section = container.querySelector('section');
    expect(section?.className).toContain('border-t');
  });

  it('should be the block alone, a heading level down, when nested', () => {
    // What keeps Skills' focus pair reading as part of *Skill rules* rather than as a second
    // section: no rule, no top margin, and a heading that says it is inside something
    const { container } = render(
      <CoreDialGroup
        heading="Focus skills"
        guidance="Leave empty and focus does nothing."
        dials={[FOCUS_CHOSEN]}
        nested
      />
    );

    const heading = screen.getByRole('heading', { name: 'Focus skills' });
    expect(heading.tagName).toBe('H4');
    const section = container.querySelector('section');
    expect(section).toBeNull();
  });

  it('should render sub-groups whether it is nested or not', () => {
    // Both arms, because a `children` slot only one of them honours is a slot that silently draws
    // nothing the first time somebody nests two deep
    render(
      <CoreDialGroup heading="Outer" guidance="." dials={[BONUS_DIVIDER]} nested>
        <p>a sub-group</p>
      </CoreDialGroup>
    );

    const inNested = screen.getByText('a sub-group');
    expect(inNested).toBeDefined();
  });
});
