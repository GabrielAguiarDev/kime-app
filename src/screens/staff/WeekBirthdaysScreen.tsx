import { router } from 'expo-router';

import { Box, Card, EmptyState, LoadError, Screen, Spinner, Text } from '@components';
import { useAcademyToday } from '@domain/Classes';
import { useActiveGym } from '@services/activeGym';

import { BirthdayRow } from './BirthdayRow';
import { useWeekBirthdayMembers } from './useStudentAttention';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const TITLE = 'Aniversariantes';

/**
 * Aniversariantes da semana: active members with a birthday this week
 * (Monday–Sunday), by day. The owner sees everyone; an instructor only the
 * members of their modalities (week_birthdays). Tap = the member's detail.
 */
export function WeekBirthdaysScreen() {
  const { active, isOwner } = useActiveGym();
  const academyId = active?.gymId;
  const today = useAcademyToday(academyId);
  const { list, isLoading, isError, refetch } = useWeekBirthdayMembers(academyId);

  if (!academyId || isLoading || today.isLoading) {
    return (
      <Screen nativeHeader title={TITLE} onBack={back}>
        <Spinner accessibilityLabel="Carregando" />
      </Screen>
    );
  }
  if (isError || today.isError || !today.data) {
    return (
      <Screen nativeHeader title={TITLE} onBack={back}>
        <LoadError
          title="Não foi possível carregar os aniversariantes"
          onRetry={() => {
            refetch();
            void today.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen nativeHeader title={TITLE} onBack={back}>
      <Box gap="s24">
        <Text variant="body" color="textMuted">
          {isOwner
            ? 'Quem faz aniversário nesta semana, de segunda a domingo.'
            : 'Quem das suas modalidades faz aniversário nesta semana, de segunda a domingo.'}
        </Text>
        {list.length === 0 ? (
          <EmptyState visual="icon" icon="birthday" title="Nenhum aniversariante nesta semana." />
        ) : (
          <Card>
            {list.map(({ birthday, member, detail }, index) => (
              <BirthdayRow
                key={member.id}
                birthday={birthday}
                member={member}
                detail={detail}
                today={today.data!}
                last={index === list.length - 1}
              />
            ))}
          </Card>
        )}
      </Box>
    </Screen>
  );
}
