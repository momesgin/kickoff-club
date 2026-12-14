'use client';

import { Button } from '@kickoff/ui';
import { useFormStatus } from 'react-dom';

import { disconnectMyApp } from '../actions.ts';

function Submit({ name }: { readonly name: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" kind="outline" loading={pending} aria-label={`Disconnect ${name}`}>
      Disconnect
    </Button>
  );
}

/** Disconnects one AI app. Reversible: the person can connect it again from the app. */
export function DisconnectButton({
  clientId,
  name,
}: {
  readonly clientId: string;
  readonly name: string;
}) {
  return (
    <form action={disconnectMyApp}>
      <input type="hidden" name="clientId" value={clientId} />
      <Submit name={name} />
    </form>
  );
}
