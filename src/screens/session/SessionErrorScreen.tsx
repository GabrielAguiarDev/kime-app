import { useState } from 'react';

import { Box, Button, EmptyState, Screen, Text } from '@components';
import { useSignOut } from '@domain/Auth';
import { errorMessage } from '@infra/supabase';

export function SessionErrorScreen({ error, onRetry, retrying }: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const signOut = useSignOut();
  const [exitError, setExitError] = useState<string | null>(null);
  return (
    <Screen title="Não foi possível acessar sua conta" footer={
      <Box gap="s12">
        <Button title="Tentar novamente" loading={retrying} disabled={signOut.isPending} onPress={onRetry} />
        <Button title="Sair do app" variant="secondary" loading={signOut.isPending} onPress={() => {
          setExitError(null);
          signOut.mutate(undefined, { onError: (e) => setExitError(errorMessage(e)) });
        }} />
        {exitError ? <Text color="danger">{exitError}</Text> : null}
      </Box>
    }>
      <EmptyState error title={errorMessage(error)} description="Tente novamente. Se o problema continuar, entre em contato com o suporte do Kimi e informe a mensagem acima. Você também pode sair do app e entrar novamente." />
    </Screen>
  );
}
