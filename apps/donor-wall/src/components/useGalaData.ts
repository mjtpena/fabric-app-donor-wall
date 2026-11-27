import { useCallback, useMemo } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';

import { actorFromPerson, loadGalaSnapshot, type Actor, type GalaSnapshot } from '../domain/store';
import type { Schema } from '../model';

export function useGalaData(pollMs = 5000) {
  const { store, me, config } = useApp<Schema>();

  const loader = useCallback(() => loadGalaSnapshot(store), [store]);
  const state = useAsync<GalaSnapshot | null>(loader, [loader]);

  usePolling(state.reload, pollMs);

  const actor: Actor = useMemo(() => {
    const persona = config.personas.find((p) => p.sub === me.sub);
    return actorFromPerson(me, persona?.role);
  }, [me, config.personas]);

  return {
    state,
    snapshot: state.data,
    actor,
    reload: state.reload,
  };
}
