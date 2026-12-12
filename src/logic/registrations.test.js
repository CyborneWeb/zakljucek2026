import { describe, it, expect } from 'vitest';
import {
  MAX_REGULAR_MEMBERS,
  MAX_RESERVE_MEMBERS,
  MUNICIPAL_SOCIETIES,
  buildRegistrationEventId,
  generateAutoTeamName,
  validateTeamRegistration,
} from './registrations.js';
import { parseRouteFromHash, parseRouteFromLocation } from './sharing.js';

describe('Municipal team registrations logic', () => {
  it('lists all 7 required municipal societies without PGD prefix', () => {
    expect(MUNICIPAL_SOCIETIES).toEqual([
      'Trebija',
      'Sovodenj',
      'Gorenja vas',
      'Lučine',
      'Javorje',
      'Poljane',
      'Hotavlje',
    ]);
  });

  it('auto-generates sequential team names per society without PGD prefix', () => {
    expect(generateAutoTeamName('Trebija', [])).toBe('Trebija 1');
    expect(generateAutoTeamName('Trebija', ['Trebija 1', 'Sovodenj 1'])).toBe('Trebija 2');
    expect(generateAutoTeamName('Trebija', ['trebija 1', 'Trebija 3'])).toBe('Trebija 2');
    expect(generateAutoTeamName('Gorenja vas', ['Gorenja vas 1'])).toBe('Gorenja vas 2');
  });

  it('validates registration, enforces member/reserve caps, and separates public vs private fields', () => {
    const valid = validateTeamRegistration(
      {
        teamName: '',
        society: 'Trebija',
        members: ['Matic', 'Jan', 'Luka', 'Ana'],
        reserves: ['Bojan', 'Tina'],
        leaderName: 'Matic Štucin',
        contactPhone: '041 123 456',
        contactEmail: 'matic@example.si',
        notes: 'Pridemo 10 minut prej.',
      },
      ['Trebija 1']
    );

    expect(valid.ok).toBe(true);
    expect(valid.registration.teamName).toBe('Trebija 2');
    expect(valid.registration.autoNamed).toBe(true);
    expect(valid.registration.members).toHaveLength(MAX_REGULAR_MEMBERS);
    expect(valid.registration.reserves).toHaveLength(MAX_RESERVE_MEMBERS);

    // Public team record must NOT leak phone, email, leaderName, or notes
    expect(valid.publicTeam).toEqual({
      teamName: 'Trebija 2',
      society: 'Trebija',
      autoNamed: true,
      membersCount: 4,
      reservesCount: 2,
    });
    expect('contactPhone' in valid.publicTeam).toBe(false);
    expect('contactEmail' in valid.publicTeam).toBe(false);
    expect('notes' in valid.publicTeam).toBe(false);
  });

  it('rejects invalid society, missing contact, too many members/reserves, and duplicate custom names', () => {
    expect(
      validateTeamRegistration({
        society: 'Neznano društvo',
        members: ['A'],
        leaderName: 'Vodja',
        contactPhone: '041123456',
      }).error
    ).toBe('invalid_society');

    expect(
      validateTeamRegistration({
        society: 'Poljane',
        members: ['A', 'B', 'C', 'D', 'E'],
        leaderName: 'Vodja',
        contactPhone: '041123456',
      }).error
    ).toBe('too_many_members');

    expect(
      validateTeamRegistration({
        society: 'Poljane',
        members: ['A'],
        reserves: ['R1', 'R2', 'R3'],
        leaderName: 'Vodja',
        contactPhone: '041123456',
      }).error
    ).toBe('too_many_reserves');

    expect(
      validateTeamRegistration({
        society: 'Hotavlje',
        members: ['A'],
        leaderName: 'Vodja',
        contactPhone: '',
        contactEmail: '',
      }).error
    ).toBe('need_contact');

    expect(
      validateTeamRegistration(
        {
          teamName: 'Gasilski asi',
          society: 'Javorje',
          members: ['A'],
          leaderName: 'Vodja',
          contactEmail: 'vodja@pgd.si',
        },
        ['gasilski asi']
      ).error
    ).toBe('duplicate_team_name');
  });

  it('parses clean paths and legacy hash routes for registrations and builds clean event slugs', () => {
    expect(parseRouteFromLocation({ pathname: '/prijava/cornhole-2026', hash: '' })).toEqual({
      mode: 'register',
      eventId: 'cornhole-2026',
    });
    expect(parseRouteFromLocation({ pathname: '/watch/k7m4px', hash: '' })).toEqual({
      mode: 'watch',
      code: 'K7M4PX',
    });
    expect(parseRouteFromLocation({ pathname: '/', hash: '#/prijava/cornhole-2026' })).toEqual({
      mode: 'register',
      eventId: 'cornhole-2026',
    });
    expect(parseRouteFromHash('#/register/test-turnir')).toEqual({
      mode: 'register',
      eventId: 'test-turnir',
    });
    const slug = buildRegistrationEventId('Cornhole turnir 2026 — ČŠŽ');
    expect(slug).toMatch(/^cornhole-turnir-2026-csz-[a-z0-9]{4}$/);
  });
});
