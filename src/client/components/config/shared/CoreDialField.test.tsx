/**
 * Core Dial Field Tests (TICKET-RACE-06)
 *
 * The store is real with storage mocked, so an accepted edit really goes through `updateConstant`
 * and a refused one really leaves the ruleset alone — which is the pair the field exists to keep
 * apart.
 *
 * **Every case names a registry entry rather than a fixture dial**, and that is the subject: the
 * label, the unit, the guidance and the refusal are supposed to come from
 * `shared/engine/coreDials.ts`, so a test that invented its own dial would prove the component can
 * render *a* dial and nothing about the eight it will actually be given.
 *
 * **Validates: Requirements 21.4, 21.5, 21.6; Requirement 23**
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FOCUS_CHOSEN,
  POINTS_PER_LEVEL,
  RACE_BLEND_DIVISOR,
  RACE_COUNT,
} from '#shared/engine/coreDials';
import type { Configuration, Constant } from '#shared/types/config';

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../stores/configStore';
import { CoreDialField } from './CoreDialField';

/**
 * One stated dial
 *
 * `description` is deliberately empty: the ruleset's words win over the registry's, so an empty one
 * is what makes the fallback the thing under test in the cases that assert the registry's sentence.
 * The case named *the ruleset's own words win* states both and asserts the other direction.
 */
function statedDial(name: string, displayName: string, value: number): Constant {
  return { id: `const-${name}`, name, displayName, description: '', value };
}

function configWith(constants: Constant[]): Configuration {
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

/** The ruleset as a fresh one states the three dials these cases turn */
function seededConfig(): Configuration {
  const raceCount = statedDial(RACE_COUNT.name, RACE_COUNT.displayName, RACE_COUNT.seed);
  const divisor = statedDial(
    RACE_BLEND_DIVISOR.name,
    RACE_BLEND_DIVISOR.displayName,
    RACE_BLEND_DIVISOR.seed
  );
  const perLevel = statedDial(
    POINTS_PER_LEVEL.name,
    POINTS_PER_LEVEL.displayName,
    POINTS_PER_LEVEL.seed
  );

  return configWith([raceCount, divisor, perLevel]);
}

/** What the ruleset currently holds for one dial */
function storedValue(name: string): number | undefined {
  const { config } = useConfigStore.getState();
  const constants = config?.constants ?? [];
  const stated = constants.find((constant) => constant.name === name);
  return stated?.value;
}

describe('CoreDialField', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const config = seededConfig();
    useConfigStore.setState({ config, isLoaded: true });
  });

  it('should fall back to the registry for words the ruleset does not state', () => {
    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
    expect(box.value).toBe('2');
    expect(box.type).toBe('number');

    const guidance = screen.getByText(RACE_COUNT.description);
    expect(guidance).toBeDefined();
  });

  it('should append the unit to the label for the one dial that has one', () => {
    // `points_per_level` is the registry's only unit today; the race dials are bare counts, so
    // this is the case that keeps the label builder honest
    render(<CoreDialField dial={POINTS_PER_LEVEL} />);

    const labelled = `${POINTS_PER_LEVEL.displayName} (${POINTS_PER_LEVEL.unit})`;
    const box = screen.getByLabelText(labelled) as HTMLInputElement;
    expect(box.value).toBe('3');
  });

  it('should write an accepted edit through the store action', () => {
    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText(RACE_COUNT.displayName);
    fireEvent.change(box, { target: { value: '3' } });

    const written = storedValue(RACE_COUNT.name);
    expect(written).toBe(3);
  });

  it('should refuse a fractional race count, naming what the reader needs', () => {
    // The predicate is `RACE_COUNT.accepts`, not a second copy: half a parent is not a thing the
    // blend can divide by
    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
    fireEvent.change(box, { target: { value: '2.5' } });

    const refusal = `${RACE_COUNT.displayName} must be ${RACE_COUNT.requires}.`;
    const shown = screen.getByText(refusal);
    expect(shown).toBeDefined();

    // Shown as typed, and not written: the ruleset still holds the number the engine can use
    expect(box.value).toBe('2.5');
    const unchanged = storedValue(RACE_COUNT.name);
    expect(unchanged).toBe(2);
  });

  it('should refuse a divisor of zero, which would make every blended base infinite', () => {
    render(<CoreDialField dial={RACE_BLEND_DIVISOR} />);

    const box = screen.getByLabelText(RACE_BLEND_DIVISOR.displayName);
    fireEvent.change(box, { target: { value: '0' } });

    const refusal = `${RACE_BLEND_DIVISOR.displayName} must be ${RACE_BLEND_DIVISOR.requires}.`;
    const shown = screen.getByText(refusal);
    expect(shown).toBeDefined();

    const unchanged = storedValue(RACE_BLEND_DIVISOR.name);
    expect(unchanged).toBe(2);
  });

  it('should accept a race count of zero, because a raceless ruleset is one somebody may want', () => {
    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText(RACE_COUNT.displayName);
    fireEvent.change(box, { target: { value: '0' } });

    const written = storedValue(RACE_COUNT.name);
    expect(written).toBe(0);
  });

  it('should refuse an emptied box rather than writing a dial the engine cannot read', () => {
    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText(RACE_COUNT.displayName);
    fireEvent.change(box, { target: { value: '' } });

    const refusal = `${RACE_COUNT.displayName} needs a value.`;
    const shown = screen.getByText(refusal);
    expect(shown).toBeDefined();

    const unchanged = storedValue(RACE_COUNT.name);
    expect(unchanged).toBe(2);
  });

  it('should use the ruleset’s own words over the registry’s, because they are the User’s', () => {
    // TICKET-CORE-02 protects a dial's *identity* and leaves its display name and description
    // editable, and `/config/constants` and every validation message already render the stored
    // ones. A dial renamed there has to read the same way here.
    const renamed: Constant = {
      id: `const-${RACE_COUNT.name}`,
      name: RACE_COUNT.name,
      displayName: 'Parents',
      description: 'How many people a duckling takes after.',
      value: 2,
    };
    const config = configWith([renamed]);
    useConfigStore.setState({ config, isLoaded: true });

    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText('Parents') as HTMLInputElement;
    expect(box.value).toBe('2');
    const guidance = screen.getByText('How many people a duckling takes after.');
    expect(guidance).toBeDefined();

    // And the refusal follows the label rather than the registry, so one field says one name
    fireEvent.change(box, { target: { value: '2.5' } });
    const refusal = screen.getByText(`Parents must be ${RACE_COUNT.requires}.`);
    expect(refusal).toBeDefined();
  });

  it('should drop a refused draft once the ruleset moves out from under it', () => {
    // `draft ?? stored` would prefer the draft forever. An import, an edit on /config/constants or
    // a reconcile after a PUT all change the ruleset without touching this box, and a box still
    // showing `2.5` with an error would be describing a ruleset nobody holds any more.
    render(<CoreDialField dial={RACE_COUNT} />);

    const box = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
    fireEvent.change(box, { target: { value: '2.5' } });
    expect(box.value).toBe('2.5');

    const elsewhere = statedDial(RACE_COUNT.name, RACE_COUNT.displayName, 4);
    const moved = configWith([elsewhere]);
    // Wrapped, because nothing in this test is a React event: in the app the write that moves the
    // ruleset arrives through one, and React commits it before the box is next read
    act(() => {
      useConfigStore.setState({ config: moved, isLoaded: true });
    });

    const rerendered = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
    expect(rerendered.value).toBe('4');
    const refusal = `${RACE_COUNT.displayName} must be ${RACE_COUNT.requires}.`;
    const gone = screen.queryByText(refusal);
    expect(gone).toBeNull();
  });

  it('should render nothing for a dial the ruleset does not state', () => {
    // The two focus dials are exempt from seeding (v4.2 D4), so absence is a real answer rather
    // than a gap to fill with a zero. TICKET-SKL-06 gives that answer a field of its own.
    const { container } = render(<CoreDialField dial={FOCUS_CHOSEN} />);

    expect(container.innerHTML).toBe('');
  });
});
