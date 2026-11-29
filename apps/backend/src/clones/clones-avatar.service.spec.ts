import { ClonesService } from './clones.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CLONE_AVATARS,
} from './clone-avatar.catalog';

describe('ClonesService avatar persistence', () => {
  let prisma: any;
  let service: ClonesService;

  beforeEach(() => {
    prisma = {
      clone: {
        update: jest.fn(),
      },
    };
    service = new ClonesService(
      prisma as PrismaService,
      {} as NotificationsService,
    );
  });

  it('stores the validated Clone appearance', async () => {
    const appearance = CLONE_AVATARS[0].defaults;
    prisma.clone.update.mockResolvedValue({
      id: 'clone-1',
      userId: 'user-1',
      name: 'My Clone',
      avatarConfig: JSON.stringify(appearance),
      traits: [],
    });

    const result = await service.updateCloneAvatar('user-1', appearance);

    expect(prisma.clone.update).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: { avatarConfig: JSON.stringify(appearance) },
      include: { traits: true },
    });
    expect(result.avatarConfig).toBe(JSON.stringify(appearance));
  });

  it('clears the stored appearance when reset', async () => {
    prisma.clone.update.mockResolvedValue({
      id: 'clone-1',
      userId: 'user-1',
      name: 'My Clone',
      avatarConfig: null,
      traits: [],
    });

    const result = await service.resetCloneAvatar('user-1');

    expect(prisma.clone.update).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: { avatarConfig: null },
      include: { traits: true },
    });
    expect(result.avatarConfig).toBeNull();
  });
});
