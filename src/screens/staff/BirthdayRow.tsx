import { router } from 'expo-router';

import { PersonRow, Text } from '@components';
import { birthdayLabel, type GymMember, type WeekBirthday } from '@domain/Membership';

/**
 * A birthday of the week: name, photo, "Hoje" (accent) / "Amanhã" / "Sexta, 28/11"
 * and, smaller, the student's modalities (or the role of owner / instructor).
 * Tap = the member's detail.
 */
export function BirthdayRow({ birthday, member, detail, today, last }: {
  birthday: WeekBirthday;
  member: GymMember;
  /** "Muay Thai, Jiu-Jitsu" or "Professor"; empty = nothing. */
  detail: string;
  today: string;
  last: boolean;
}) {
  const isToday = birthday.birthday === today;
  return (
    <PersonRow
      name={member.fullName}
      avatarPath={member.avatarPath}
      competitor={member.isCompetitor}
      last={last}
      secondary={
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          <Text variant="caption" color={isToday ? 'accent' : 'textMuted'}>
            {birthdayLabel(birthday.birthday, today)}
          </Text>
          {detail ? ` · ${detail}` : ''}
        </Text>
      }
      onPress={() => router.push({ pathname: '/member/[membershipId]', params: { membershipId: member.id } })}
    />
  );
}
