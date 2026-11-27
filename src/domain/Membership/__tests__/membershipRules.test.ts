import {
  activeMemberships,
  birthdayCloseness,
  birthdayLabel,
  inactiveDays,
  inactiveLabel,
  isOwnerRole,
  isStaffRole,
  resolveActiveMembership,
  splitMembers,
} from '../membershipRules';
import type { Membership } from '../membershipTypes';

const m = (gymId: string, status: Membership['status'], role: Membership['role'] = 'student'): Membership => ({
  id: `m-${gymId}`,
  gymId,
  gymName: `Gym ${gymId}`,
  gymLogoUrl: null,
  role,
  status,
  isCompetitor: false,
  competitorInvitedAt: null,
  competitorSince: null,
  decidedAt: null,
  modalities: [],
});

describe('resolveActiveMembership', () => {
  it('returns null when there is no active membership', () => {
    expect(resolveActiveMembership([m('a', 'pending'), m('b', 'rejected')], null)).toBeNull();
  });

  it('prefers the stored gym when it is still active', () => {
    const list = [m('a', 'active'), m('b', 'active', 'instructor')];
    expect(resolveActiveMembership(list, 'b')?.gymId).toBe('b');
  });

  it('falls back to the first active gym when the stored one is no longer active', () => {
    const list = [m('a', 'rejected'), m('b', 'active')];
    expect(resolveActiveMembership(list, 'a')?.gymId).toBe('b');
  });

  it('ignores pending memberships', () => {
    expect(activeMemberships([m('a', 'pending'), m('b', 'active')]).map((x) => x.gymId)).toEqual(['b']);
  });
});

describe('roles', () => {
  it('owner and professor are staff; only the owner is owner', () => {
    expect([isStaffRole('owner'), isStaffRole('instructor'), isStaffRole('student'), isStaffRole(null)]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect([isOwnerRole('owner'), isOwnerRole('instructor'), isOwnerRole('student')]).toEqual([true, false, false]);
  });

  it('splits members into staff (owner first) and students', () => {
    const list = [
      { id: '1', role: 'student' as const },
      { id: '2', role: 'instructor' as const },
      { id: '3', role: 'owner' as const },
      { id: '4', role: 'student' as const },
    ];
    const { staff, students } = splitMembers(list);
    expect(staff.map((m) => m.id)).toEqual(['3', '2']);
    expect(students.map((m) => m.id)).toEqual(['1', '4']);
  });
});

describe('inactiveLabel', () => {
  const s = (lastClassDate: string | null, joinedOn: string) => ({
    membershipId: 'm',
    userId: 'u',
    lastClassDate,
    joinedOn,
    inactiveSince: lastClassDate ?? joinedOn,
  });
  it('counts from the last class', () => {
    expect(inactiveDays(s('2026-10-25', '2026-01-01'), '2026-11-12')).toBe(18);
    expect(inactiveLabel(s('2026-10-25', '2026-01-01'), '2026-11-12')).toBe('Último treino há 18 dias');
  });
  it('counts from the join day for who never trained', () => {
    expect(inactiveLabel(s(null, '2026-10-23'), '2026-11-12')).toBe('Sem treino desde que entrou · há 20 dias');
  });
});

describe('birthdayLabel', () => {
  const today = '2026-11-26'; // Thursday
  it('names today, tomorrow and yesterday', () => {
    expect(birthdayLabel('2026-11-26', today)).toBe('Hoje');
    expect(birthdayLabel('2026-11-27', today)).toBe('Amanhã');
    expect(birthdayLabel('2026-11-25', today)).toBe('Ontem');
  });
  it('uses the weekday and the day for the rest of the week', () => {
    expect(birthdayLabel('2026-11-23', today)).toBe('Segunda, 23/11');
    expect(birthdayLabel('2026-11-29', today)).toBe('Domingo, 29/11');
  });
});

describe('birthdayCloseness', () => {
  it('puts today first, then the next days, then the past days (most recent first)', () => {
    const today = '2026-11-26'; // Thursday
    const week = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];
    const sorted = [...week].sort((a, b) => birthdayCloseness(a, today) - birthdayCloseness(b, today));
    expect(sorted).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-25', '2026-11-24', '2026-11-23']);
  });
});
