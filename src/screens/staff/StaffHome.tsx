import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Avatar, BigCounter, Box, Button, Card, EmptyState, Icon, LoadError, StatusBadge, Text, Spinner } from '@components';
import {
  attendanceCounts,
  nextClass,
  nowTimeIn,
  startsInLabel,
  useAcademyCheckins,
  useAcademyCheckinsBetween,
  useAcademyToday,
  useClassSessionsBetween,
  useSchedules,
  useModalities,
  WEEKDAY_LABELS,
  weekdayOf,
  weekStart,
  type NextClass,
} from '@domain/Classes';
import { countdownLabel, daysBetween, formatLocalDate, upcomingChampionships, useChampionships } from '@domain/Competition';
import { birthdayCloseness, usePendingRequests } from '@domain/Membership';
import { rankingPeriod, useRanking } from '@domain/Ranking';
import { PlatformNoticesSection } from '@screens/announcements/PlatformNoticesSection';
import { StaffEventsSection } from '@screens/events/HomeEventsSection';
import { OwnerFinanceCard } from '@screens/finance/OwnerFinanceCard';
import { useActiveGym } from '@services/activeGym';
import { haptics } from '@utils/haptics';

import { BirthdayRow } from './BirthdayRow';
import { useGraduationReady, useInactiveMembers, useWeekBirthdayMembers } from './useStudentAttention';

/** Academy calendar (fixed time zone, see academies.timezone). */
const ACADEMY_TIME_ZONE = 'America/Sao_Paulo';
/** Championships within this many days show up as a notice. */
const CHAMPIONSHIP_NOTICE_DAYS = 30;

/**
 * Início (owner / instructor): only the next class (attendance and timer),
 * the owner's "Mensalidades" card (unpaid charges, finance on), "Pendências" (join requests, students ready
 * to graduate, inactive students, a championship in the next 30 days) only when there are any, "Aniversariantes da semana" (only when there are any),
 * the next events ("Novo evento") and the week summary.
 */
export function StaffHome() {
  const { active, isOwner } = useActiveGym();
  const academyId = active?.gymId;
  const today = useAcademyToday(academyId);
  const schedules = useSchedules(academyId);
  const checkins = useAcademyCheckins(academyId, today.data);

  if (today.isLoading || schedules.isLoading) return <Spinner accessibilityLabel="Carregando" />;
  if (today.isError || schedules.isError || !today.data || !academyId) {
    return (
      <LoadError
        title="Não foi possível carregar as aulas de hoje"
        onRetry={() => {
          void today.refetch();
          void schedules.refetch();
        }}
      />
    );
  }

  const all = schedules.data ?? [];
  const next = nextClass(all, today.data, nowTimeIn(ACADEMY_TIME_ZONE));

  return (
    // Same space above the first card as between the sections (the header has no large title here).
    <Box gap="s32" paddingTop="s32">
      {/* Notice from the Kimi team (newest, until "Entendi"). */}
      <PlatformNoticesSection />
      {all.length === 0 ? (
        <EmptyState
          title="Nenhum horário cadastrado."
          description={isOwner ? 'Cadastre as aulas da semana em Aulas.' : 'O proprietário cadastra os horários.'}
        />
      ) : next ? (
        <NextClassCard next={next} counts={attendanceCounts(checkins.data ?? [], next.schedule.id)} />
      ) : null}

      {isOwner ? <OwnerFinanceCard academyId={academyId} /> : null}
      <Pending academyId={academyId} today={today.data} />
      <WeekBirthdays academyId={academyId} today={today.data} />
      <StaffEventsSection academyId={academyId} today={today.data} />
      <WeekSummary academyId={academyId} today={today.data} />
    </Box>
  );
}

function NextClassCard({ next, counts }: { next: NextClass; counts: { confirmed: number; pending: number } }) {
  const { schedule, date, status } = next;
  const isToday = status !== 'later';
  const when = isToday
    ? startsInLabel(next)
    : `${WEEKDAY_LABELS[weekdayOf(date)].long}, ${formatLocalDate(date).replace(/ \d{4}$/, '')}`;
  return (
    <Card gap="s16" selected={status === 'live'}>
      <Text variant="captionCaps">{isToday ? 'Próxima aula' : 'Próxima aula da semana'}</Text>
      <Box flexDirection="row" alignItems="flex-end" gap="s12">
        <Text variant="displayLg">{schedule.startTime}</Text>
        <Box flex={1} paddingBottom="s4">
          <Text variant="heading">{schedule.modality}</Text>
          <Text variant="body" color={status === 'live' ? 'accent' : 'textMuted'}>
            {when}
          </Text>
        </Box>
      </Box>
      {isToday ? (
        <>
          <Box flexDirection="row" alignItems="center" gap="s12">
            <Text variant="bodyStrong">
              {counts.confirmed} {counts.confirmed === 1 ? 'confirmado' : 'confirmados'}
            </Text>
            {counts.pending > 0 ? (
              <StatusBadge status="pending" label={counts.pending === 1 ? '1 pendente' : `${counts.pending} pendentes`} />
            ) : (
              <Text variant="caption">nenhum pendente</Text>
            )}
          </Box>
          <Box flexDirection="row" gap="s12">
            <Box flex={1}>
              <Button
                title="Presença"
                icon="checks"
                onPress={() => router.push({ pathname: '/presenca', params: { schedule: schedule.id, date } })}
              />
            </Box>
            <Box flex={1}>
              <Button
                title="Timer"
                icon="timer"
                variant="secondary"
                onPress={() => router.navigate({ pathname: '/timer', params: { modality: schedule.modalityId } })}
              />
            </Box>
          </Box>
        </>
      ) : null}
    </Card>
  );
}

/**
 * "Pendências", only when there is something: join requests waiting, students
 * ready to graduate, inactive students, a championship in the next 30 days.
 */
function Pending({ academyId, today }: { academyId: string; today: string }) {
  const requests = usePendingRequests(academyId);
  const championships = useChampionships(academyId);
  const graduation = useGraduationReady(academyId);
  const inactive = useInactiveMembers(academyId);
  const pendingCount = requests.data?.length ?? 0;
  // One student ready in two modalities counts once.
  const readyCount = new Set(graduation.ready.map((r) => r.membershipId)).size;
  const inactiveCount = inactive.list.length;
  const soon = upcomingChampionships(championships.data ?? [], today).filter(
    (c) => daysBetween(today, c.eventDate) <= CHAMPIONSHIP_NOTICE_DAYS,
  );
  if (pendingCount === 0 && readyCount === 0 && inactiveCount === 0 && soon.length === 0) return null;

  return (
    <Box gap="s12">
      <Text variant="captionCaps">Pendências</Text>
      {pendingCount > 0 ? (
        <Card
          onPress={() => router.push('/pedidos')}
          accessibilityLabel={`${pendingCount} pedidos de entrada aguardando. Abrir`}
          flexDirection="row"
          alignItems="center"
          gap="s12"
        >
          <Icon name="users" color="accent" active />
          <Text variant="bodyStrong" flex={1}>
            {pendingCount === 1 ? '1 pedido de entrada aguardando' : `${pendingCount} pedidos de entrada aguardando`}
          </Text>
          <Icon name="chevronRight" color="textMuted" />
        </Card>
      ) : null}
      {readyCount > 0 ? (
        <Card
          onPress={() => router.push('/prontos-para-graduar')}
          accessibilityLabel={`${readyCount} ${readyCount === 1 ? 'aluno pronto' : 'alunos prontos'} para graduar. Abrir`}
          flexDirection="row"
          alignItems="center"
          gap="s12"
        >
          <Icon name="belt" color="accent" active />
          <Text variant="bodyStrong" flex={1}>
            {readyCount === 1 ? '1 aluno pronto para graduar' : `${readyCount} alunos prontos para graduar`}
          </Text>
          <Icon name="chevronRight" color="textMuted" />
        </Card>
      ) : null}
      {inactiveCount > 0 ? (
        <Card
          onPress={() => router.push('/sumidos')}
          accessibilityLabel={`${inactiveCount} ${inactiveCount === 1 ? 'aluno sumido' : 'alunos sumidos'}. Abrir`}
          flexDirection="row"
          alignItems="center"
          gap="s12"
        >
          <Icon name="inactive" color="accent" active />
          <Text variant="bodyStrong" flex={1}>
            {inactiveCount === 1 ? '1 aluno sumido' : `${inactiveCount} alunos sumidos`}
          </Text>
          <Icon name="chevronRight" color="textMuted" />
        </Card>
      ) : null}
      {soon.map((c) => (
        <Card
          key={c.id}
          onPress={() => router.push({ pathname: '/academy/championship', params: { id: c.id } })}
          accessibilityLabel={`${c.name}: ${countdownLabel(daysBetween(today, c.eventDate))}. Abrir campeonato`}
          flexDirection="row"
          alignItems="center"
          gap="s12"
        >
          <Icon name="trophy" color="accent" active />
          <Box flex={1} gap="s4">
            <Text variant="bodyStrong">{c.name}</Text>
            <Text variant="caption">
              {countdownLabel(daysBetween(today, c.eventDate))} · {formatLocalDate(c.eventDate)}
            </Text>
          </Box>
          <Icon name="chevronRight" color="textMuted" />
        </Card>
      ))}
    </Box>
  );
}

/** Birthdays shown on Início; "Ver todos" opens the whole week. */
const HOME_BIRTHDAYS = 3;

/**
 * "Aniversariantes da semana", only when there is someone: the members closest
 * to today (today, the next days, then the days that passed) and "Ver todos"
 * when there are more. Tap = the member's detail.
 */
function WeekBirthdays({ academyId, today }: { academyId: string; today: string }) {
  const { list } = useWeekBirthdayMembers(academyId);
  if (list.length === 0) return null;

  const closest = [...list]
    .sort((a, b) => birthdayCloseness(a.birthday.birthday, today) - birthdayCloseness(b.birthday.birthday, today))
    .slice(0, HOME_BIRTHDAYS);

  return (
    <Box gap="s12">
      <Box flexDirection="row" alignItems="center" gap="s12">
        <Text variant="captionCaps" flex={1} numberOfLines={1}>
          Aniversariantes da semana
        </Text>
        {list.length > HOME_BIRTHDAYS ? (
          // A caption-sized link (no pressed fill): a full button would spill over the card below.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver todos os ${list.length} aniversariantes da semana`}
            hitSlop={14}
            onPress={() => {
              haptics.tap();
              router.push('/aniversariantes');
            }}
          >
            {({ pressed }) => (
              <Text variant="captionCaps" color="accent" style={{ opacity: pressed ? 0.5 : 1 }}>
                Ver todos
              </Text>
            )}
          </Pressable>
        ) : null}
      </Box>
      <Card>
        {closest.map(({ birthday, member, detail }, index) => (
          <BirthdayRow key={member.id} birthday={birthday} member={member} detail={detail} today={today} last={index === closest.length - 1} />
        ))}
      </Card>
    </Box>
  );
}

/** Classes given and attendances this week (Monday–today), and the top 3 of the first modality. */
function WeekSummary({ academyId, today }: { academyId: string; today: string }) {
  const from = weekStart(today);
  const sessions = useClassSessionsBetween(academyId, from, today);
  const checkins = useAcademyCheckinsBetween(academyId, from, today);
  const modalities = useModalities(academyId);
  const modality = modalities.data?.[0];
  const ranking = useRanking(academyId, modality?.id, rankingPeriod(today));
  const attendances = (checkins.data ?? []).filter((c) => c.status === 'confirmed').length;
  const top = (ranking.data ?? []).filter((e) => e.status === 'ranked').slice(0, 3);

  return (
    <Box gap="s12">
      <Text variant="captionCaps">Resumo da semana</Text>
      <Box flexDirection="row" gap="s12">
        <Box flex={1}>
          <Card>
            <BigCounter value={sessions.data ? sessions.data.length : '–'} label="Aulas dadas" />
          </Card>
        </Box>
        <Box flex={1}>
          <Card>
            <BigCounter value={checkins.data ? attendances : '–'} label="Presenças" />
          </Card>
        </Box>
      </Box>
      <Card gap="s12" onPress={() => router.push('/ranking')} accessibilityLabel="Ranking por modalidade. Abrir o ranking">
        <Text variant="captionCaps">{modality ? `Ranking · ${modality.name}` : 'Ranking por modalidade'}</Text>
        {modalities.isLoading || ranking.isLoading ? <Spinner /> : null}
        {ranking.data && top.length === 0 ? (
          <Text variant="body" color="textMuted">
            Nenhum aluno classificado ainda.
          </Text>
        ) : null}
        {top.map((e) => (
          <Box key={e.userId} flexDirection="row" alignItems="center" gap="s12">
            <Text variant="counter" color="accent">
              {e.position}º
            </Text>
            <Avatar name={e.fullName} path={e.avatarPath} />
            <Text variant="bodyStrong" flex={1} numberOfLines={1}>
              {e.fullName}
            </Text>
            <Text variant="caption">{e.rankingScore.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} pontos</Text>
          </Box>
        ))}
      </Card>
    </Box>
  );
}
