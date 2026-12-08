import React from 'react';
import { getSiteLockConfig } from '@/lib/siteLockActions';
import EngenhariaClient from './EngenhariaClient';

export const dynamic = 'force-dynamic';

export default async function ArquiteturaPage() {
  const lockConfig = await getSiteLockConfig();

  return (
    <EngenhariaClient
      initialIsLocked={lockConfig.isLocked}
      initialPassword={lockConfig.password}
    />
  );
}
