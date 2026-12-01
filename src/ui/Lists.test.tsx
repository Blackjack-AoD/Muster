// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../data/db';
import { removeRepo } from '../store';
import { unit, world } from '../test/fixture';
import { App } from '../app';
import {
  expectError,
  failReads,
  openCreateList,
  openHash,
  press,
  renderScreen,
  stubBrowserGaps,
  worldFiles,
} from '../test/screen';
import { Lists } from './Lists';

const UNITS = unit('tac', 'Tactical Squad', 100);

beforeEach(async () => {
  await stubBrowserGaps();
  openHash('#/');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Lists', () => {
  it('creating a list saves it and opens it', async () => {
    await openCreateList(worldFiles(UNITS));
    const create = screen.getByRole('button', { name: 'Create list' });
    fireEvent.input(screen.getByLabelText('List name'), { target: { value: 'Strike Force' } });
    fireEvent.input(screen.getByLabelText('Points limit'), { target: { value: '1500' } });
    fireEvent.click(create);

    await waitFor(() => expect(location.hash).toMatch(/^#\/r\/./));
    const [saved] = await db.rosters();
    expect(saved).toMatchObject({
      name: 'Strike Force',
      repo: 'test/repo',
      gameSystemId: 'gst',
      costLimit: 1500,
      forces: [{ forceEntryId: 'det', catalogueId: 'cat', selections: [] }],
    });
    expect(location.hash).toBe(`#/r/${saved?.uid}`);
    await screen.findByRole('heading', { name: 'Strike Force' });
    await waitFor(() => expect(document.querySelector('.pts')?.textContent).toBe('0/1,500pts'));
  });

  it("says the army's data has gone when the player removes its repo under the new list sheet", async () => {
    await openCreateList(worldFiles(UNITS));
    await removeRepo('test/repo');

    await waitFor(() => expect(screen.queryByText("This army's data isn't on the phone.")).not.toBeNull());
    expect(screen.queryByRole('button', { name: 'Create list' })).toBeNull();
  });

  it('gives the reason on the new list sheet when the army fails to load with a reason that is no Error', async () => {
    await renderScreen(<App />, { files: worldFiles(UNITS) });
    failReads('Storage is gone');
    await press('New list');
    await press('Test Army');

    await expectError('Storage is gone');
  });

  it("shows each saved list's name and points limit on a card that opens it", async () => {
    const { roster } = world(UNITS);
    await renderScreen(<Lists />, {
      files: worldFiles(UNITS),
      rosters: [
        { ...roster, uid: 'one', name: 'Strike Force', costLimit: 1500 },
        { ...roster, uid: 'two', name: 'Patrol', costLimit: 2000 },
      ],
    });

    const strikeForce = screen.getByRole('link', { name: /Strike Force/ });
    const patrol = screen.getByRole('link', { name: /Patrol/ });
    expect(strikeForce.getAttribute('href')).toBe('#/r/one');
    expect(patrol.getAttribute('href')).toBe('#/r/two');
    await within(strikeForce).findByText('/1,500');
    await within(patrol).findByText('/2,000');
  });

  it("shows each list's current points next to its points limit", async () => {
    const { roster } = world(UNITS);
    const force = { ...roster.forces[0], selections: [{ uid: 's1', key: 'tac', number: 1, children: [] }] };
    await renderScreen(<Lists />, {
      files: worldFiles(UNITS),
      rosters: [{ ...roster, uid: 'one', name: 'Strike Force', costLimit: 1500, forces: [force] }],
    });

    const card = screen.getByRole('link', { name: /Strike Force/ });
    await waitFor(() => expect(card.querySelector('.pts')?.textContent).toBe('100/1,500pts'));
    expect(card.querySelector('.pts.over')).toBeNull();
  });

  it('marks a list over its points limit on its card', async () => {
    const { roster } = world(UNITS);
    const force = { ...roster.forces[0], selections: [{ uid: 's1', key: 'tac', number: 1, children: [] }] };
    await renderScreen(<Lists />, {
      files: worldFiles(UNITS),
      rosters: [{ ...roster, uid: 'one', name: 'Patrol', costLimit: 50, forces: [force] }],
    });

    const card = screen.getByRole('link', { name: /Patrol/ });
    await waitFor(() => expect(card.querySelector('.pts.over')?.textContent).toBe('100/50pts'));
  });
});
