import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { CLONE_ONLINE_WINDOW_MS } from './clones/clones.service';

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  getHello(): string {
    return 'Hello World!';
  }

  async getPublicStats() {
    const activeSince = new Date(Date.now() - CLONE_ONLINE_WINDOW_MS);
    const [activeClones, clowdersFormed, users] = await Promise.all([
      this.prisma.clone.count({
        where: {
          isOnline: true,
          lastActive: { gte: activeSince },
        },
      }),
      this.prisma.clowder.count(),
      this.prisma.user.count(),
    ]);

    return { activeClones, clowdersFormed, users };
  }
}
