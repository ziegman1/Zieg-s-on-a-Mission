#!/usr/bin/env node
/**
 * Restore ONE STORY devotion scripture JSON from a pre-BSB backup.
 * Does not change status, titles, or body fields.
 *
 * Usage:
 *   node scripts/one-story-restore-scripture-from-backup.mjs .local/backups/where-are-you-pre-bsb-....json
 */
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const backupPath = process.argv[2];
if (!backupPath || !fs.existsSync(backupPath)) {
  console.error("Provide an existing backup JSON path.");
  process.exit(1);
}

const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
const prisma = new PrismaClient();

let updated = 0;
for (const day of backup.days || []) {
  await prisma.oneStoryDevotion.update({
    where: { id: day.id },
    data: { scripture: day.scripture },
  });
  updated++;
}
console.log(`Restored scripture for ${updated} days from ${backupPath}`);
await prisma.$disconnect();
