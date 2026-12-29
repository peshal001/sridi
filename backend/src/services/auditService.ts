import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface AuditEntry {
  adminId: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

export async function logAdminAction(entry: AuditEntry) {
  return prisma.adminActivityLog.create({
    data: {
      ...entry,
      metadata: entry.metadata ? (entry.metadata as Prisma.InputJsonValue) : undefined,
    },
  });
}
