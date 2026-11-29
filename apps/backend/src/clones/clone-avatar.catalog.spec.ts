import { BadRequestException } from '@nestjs/common';
import {
  CLONE_AVATARS,
  validateCloneAvatarAppearance,
} from './clone-avatar.catalog';

describe('Clone avatar catalog', () => {
  it('accepts each gallery avatar default', () => {
    for (const avatar of CLONE_AVATARS) {
      expect(validateCloneAvatarAppearance(avatar.defaults)).toEqual(
        avatar.defaults,
      );
    }
  });

  it('rejects options unsupported by the selected avatar', () => {
    const smartCat = CLONE_AVATARS.find(
      (avatar) => avatar.id === 'smart-cat',
    );

    expect(smartCat).toBeDefined();
    expect(() =>
      validateCloneAvatarAppearance({
        ...smartCat!.defaults,
        clothing: 'royal',
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown avatar IDs', () => {
    expect(() =>
      validateCloneAvatarAppearance({
        ...CLONE_AVATARS[0].defaults,
        avatarId: 'unknown-cat',
      }),
    ).toThrow(BadRequestException);
  });

  it('returns only supported appearance fields', () => {
    const result = validateCloneAvatarAppearance({
      ...CLONE_AVATARS[0].defaults,
      unexpectedField: 'ignored',
    });

    expect(result).not.toHaveProperty('unexpectedField');
  });
});
