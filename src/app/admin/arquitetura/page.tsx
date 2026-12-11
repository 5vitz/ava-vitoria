import React from 'react';
import { getSiteLockConfig } from '@/lib/siteLockActions';
import ArquiteturaClient from './ArquiteturaClient';

export const dynamic = 'force-dynamic';

export default async function ArquiteturaPage() {
  const lockConfig = await getSiteLockConfig();

  return (
    <ArquiteturaClient
      initialIsLocked={lockConfig.isLocked}
      initialPassword={lockConfig.password}
    />
  );
}
