import { describe, expect, it } from 'bun:test';
import type { AgendaRow } from './agenda.ts';
import type { PlanText } from './plan-text.ts';
import type { PlanView } from './plan-view.ts';
import { renderPlan } from './plan-view.ts';

// Tuesday 2026-12-08, 10:00 in Asia/Singapore (UTC+8).
const NOW = new Date('2026-12-08T02:00:00.000Z');
const ZONE = { zone: 'Asia/Singapore', source: 'store' as const, note: 'Singapore Standard Time, Singapore, UTC+8' };
const meeting = (eventId: string, start: string, end: string, subject: string, fields: Partial<AgendaRow> = {}): AgendaRow => ({
  eventId,
  start,
  end,
  subject,
  response: 'accepted',
  cancelled: false,
  ...fields,
});
const NO_TEXT: PlanText = { summary: '', needToKnow: [], doneSinceLastPlan: [], learned: [], fyi: [], rows: [], meetingNotes: {}, sections: [], noAccessNew: null };

const view = (fields: Partial<PlanView> = {}): PlanView => ({
  now: NOW,
  zone: ZONE,
  weekStart: '2026-12-07',
  made: null,
  version: '0.1.0',
  sources: [
    { source: 'decant', status: 'done' },
    { source: 'tickets', status: 'failed', reason: 'exit code 1: no token' },
  ],
  noAccess: { files: 2, unread: 1 },
  items: [],
  meetings: [],
  text: NO_TEXT,
  pastDays: [],
  notes: null,
  ...fields,
});

// A bar in a cell, as the table writes it.
const ESCAPED_BAR = String.raw`\|`;

const linesOf = (text: string): ReadonlyArray<string> => text.split('\n');

describe('the plan as a view of the data', () => {
  it('the header: the times of the zone, where the zone came from, the sources, the planned commands, no access and the version', () => {
    const plan = renderPlan(view({ made: '2026-12-07 09:00', text: { ...NO_TEXT, noAccessNew: 1 } }));

    expect(linesOf(plan).slice(0, 8)).toEqual([
      '# Plan, week of 2026-12-07',
      '',
      '- Made: 2026-12-07 09:00 · Updated: **2026-12-08 10:00**',
      '- Time zone: Asia/Singapore (from the store; the profile line "Singapore Standard Time, Singapore, UTC+8" is not a zone name)',
      '- Sources: decant done · tickets failed (exit code 1: no token)',
      '- Planned command missing: `write`',
      '- No access: 2 files (1 new), 1 report lines not read',
      '- Version: 0.1.0',
    ]);
    expect(renderPlan(view({ noAccess: null }))).toContain('- No access: 0 files');
    expect(renderPlan(view())).toContain('- Made: 2026-12-08 10:00 · Updated: **2026-12-08 10:00**');
  });

  it('the meetings of today come from the agenda, in the zone: 08:00 UTC is 16:00; a cancelled or declined meeting is left out', () => {
    const meetings = [
      meeting('E1', '2026-12-08T08:00:00Z', '2026-12-08T08:30:00Z', 'Weekly review'),
      meeting('E2', '2026-12-08T03:00:00Z', '2026-12-08T03:30:00Z', 'Cancelled call', { cancelled: true }),
      meeting('E3', '2026-12-08T04:00:00Z', '2026-12-08T05:00:00Z', 'Declined call', { response: 'declined' }),
      meeting('E4', '2026-12-08T15:30:00Z', '2026-12-08T16:30:00Z', 'Late call | with a bar'),
    ];
    const rows = [{ start: '2026-12-08T07:30:00Z', end: '2026-12-08T08:00:00Z', type: '**Prep** Weekly review', text: 'read the figures' }];
    const text: PlanText = { ...NO_TEXT, summary: 'A day of reviews.', rows, meetingNotes: { E1: 'organizer: Sender One' }, doneSinceLastPlan: ['The offer is sent'] };

    const plan = renderPlan(view({ meetings, text }));

    expect(plan).toContain(
      [
        '## Tuesday 2026-12-08 (plan made 10:00)',
        '',
        'A day of reviews.',
        '',
        'Done since last plan:',
        '- The offer is sent',
        '',
        '| Time | Type | Action |',
        '|---|---|---|',
        '| 15:30–16:00 | **Prep** Weekly review | read the figures |',
        '| 16:00–16:30 | Meeting | Weekly review (organizer: Sender One) |',
        `| 23:30–00:30 (+1) | Meeting | Late call ${ESCAPED_BAR} with a bar |`,
      ].join('\n')
    );
    expect(plan).not.toContain('Cancelled call');
    expect(plan).not.toContain('Declined call');
  });
});
