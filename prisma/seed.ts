import { PrismaClient } from "@prisma/client";
import { SEED_TRACKS } from "../src/lib/seed-tracks";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding AUMIX database with party tracks...");
  for (const track of SEED_TRACKS) {
    await prisma.track.upsert({
      where: { youtubeId: track.youtubeId },
      update: {
        title: track.title,
        artist: track.artist,
        bpm: track.bpm,
        energy: track.energy,
        vibeTags: track.vibeTags,
        hookStartSec: track.hookStartSec,
        hookEndSec: track.hookEndSec,
        fullDurationSec: track.fullDurationSec,
      },
      create: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        youtubeId: track.youtubeId,
        bpm: track.bpm,
        energy: track.energy,
        vibeTags: track.vibeTags,
        hookStartSec: track.hookStartSec,
        hookEndSec: track.hookEndSec,
        fullDurationSec: track.fullDurationSec,
      },
    });
  }
  console.log(`Seeded ${SEED_TRACKS.length} tracks successfully.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
