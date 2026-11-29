import { BadRequestException } from '@nestjs/common';

export interface CloneAvatarAppearance {
  avatarId: string;
  baseColor: string;
  accentColor: string;
  eyeColor: string;
  eyeStyle: string;
  earStyle: string;
  accessory: string;
  expression: string;
  backgroundStyle: string;
  pattern: string;
  clothing: string;
  visualStyle: string;
}

type AvatarSupport = {
  baseColors: string[];
  accentColors: string[];
  eyeColors: string[];
  eyeStyles: string[];
  earStyles: string[];
  accessories: string[];
  expressions: string[];
  backgroundStyles: string[];
  patterns: string[];
  clothing: string[];
  visualStyles: string[];
};

const baseColors = [
  { value: '#f8fafc', label: 'White' },
  { value: '#1f2937', label: 'Black' },
  { value: '#f97316', label: 'Orange' },
  { value: '#94a3b8', label: 'Grey' },
  { value: '#fef3c7', label: 'Cream' },
  { value: '#92400e', label: 'Brown' },
  { value: '#334155', label: 'Midnight Slate' },
  { value: '#f9a8d4', label: 'Pink' },
  { value: '#f1f5f9', label: 'Soft White' },
  { value: '#fbbf24', label: 'Golden' },
  { value: '#f87171', label: 'Coral' },
  { value: '#4f9fff', label: 'Blue' },
  { value: '#a78bfa', label: 'Violet' },
  { value: '#34d399', label: 'Mint' },
  { value: '#fb923c', label: 'Peach' },
  { value: '#e879f9', label: 'Fuchsia' },
];

const accentColors = [
  { value: '#4f9fff', label: 'Sky Blue' },
  { value: '#a78bfa', label: 'Violet' },
  { value: '#22d3ee', label: 'Cyan' },
  { value: '#34d399', label: 'Emerald' },
  { value: '#fbbf24', label: 'Amber' },
  { value: '#f87171', label: 'Rose' },
  { value: '#e879f9', label: 'Fuchsia' },
  { value: '#fb923c', label: 'Orange' },
  { value: '#f9a8d4', label: 'Pink' },
  { value: '#94a3b8', label: 'Slate' },
  { value: '#ffffff', label: 'White' },
  { value: '#fde68a', label: 'Soft Yellow' },
  { value: '#6ee7b7', label: 'Soft Mint' },
  { value: '#c4b5fd', label: 'Lavender' },
  { value: '#fdba74', label: 'Peach' },
  { value: '#1e293b', label: 'Deep Slate' },
];

const eyeColors = [
  { value: '#38bdf8', label: 'Blue' },
  { value: '#4ade80', label: 'Green' },
  { value: '#92400e', label: 'Brown' },
  { value: '#a78bfa', label: 'Purple' },
  { value: '#fbbf24', label: 'Amber' },
  { value: '#1f2937', label: 'Dark' },
];

const options = {
  baseColors,
  accentColors,
  eyeColors,
  eyeStyles: [
    { value: 'normal', label: 'Round', emoji: '👀' },
    { value: 'sleepy', label: 'Sleepy', emoji: '😴' },
    { value: 'star', label: 'Star', emoji: '⭐' },
    { value: 'heart', label: 'Heart', emoji: '💕' },
    { value: 'wink', label: 'Wink', emoji: '😉' },
    { value: 'serious', label: 'Serious', emoji: '😐' },
  ],
  earStyles: [
    { value: 'pointed', label: 'Pointed' },
    { value: 'rounded', label: 'Rounded' },
    { value: 'folded', label: 'Folded' },
    { value: 'fluffy', label: 'Fluffy' },
  ],
  accessories: [
    { value: 'none', label: 'None', emoji: '✕' },
    { value: 'glasses', label: 'Glasses', emoji: '🤓' },
    { value: 'sunglasses', label: 'Sunglasses', emoji: '😎' },
    { value: 'crown', label: 'Crown', emoji: '👑' },
    { value: 'headphones', label: 'Headphones', emoji: '🎧' },
    { value: 'hat', label: 'Hat', emoji: '🎩' },
    { value: 'bow', label: 'Bow', emoji: '🎀' },
    { value: 'halo', label: 'Halo', emoji: '😇' },
    { value: 'flower', label: 'Flower', emoji: '🌼' },
    { value: 'beret', label: 'Beret', emoji: '🎨' },
    { value: 'ninja-mask', label: 'Ninja mask', emoji: '🥷' },
    { value: 'space-helmet', label: 'Space helmet', emoji: '🪐' },
    { value: 'scarf', label: 'Scarf', emoji: '🧣' },
    { value: 'necklace', label: 'Necklace', emoji: '📿' },
    { value: 'tie', label: 'Tie', emoji: '👔' },
  ],
  expressions: [
    { value: 'happy', label: 'Happy', emoji: '😊' },
    { value: 'excited', label: 'Excited', emoji: '🤩' },
    { value: 'cool', label: 'Cool', emoji: '😎' },
    { value: 'curious', label: 'Curious', emoji: '🧐' },
    { value: 'mischief', label: 'Playful', emoji: '😏' },
    { value: 'sleepy', label: 'Sleepy', emoji: '😴' },
    { value: 'serious', label: 'Serious', emoji: '😐' },
    { value: 'confident', label: 'Confident', emoji: '😼' },
  ],
  backgroundStyles: [
    { value: 'gradient', label: 'Gradient' },
    { value: 'solid', label: 'Solid' },
    { value: 'glow', label: 'Glow' },
    { value: 'dark', label: 'Dark' },
  ],
  patterns: [
    { value: 'none', label: 'None' },
    { value: 'dots', label: 'Dots' },
    { value: 'stars', label: 'Stars' },
    { value: 'waves', label: 'Waves' },
  ],
  clothing: [
    { value: 'none', label: 'None' },
    { value: 'hoodie', label: 'Hoodie' },
    { value: 'jacket', label: 'Jacket' },
    { value: 'sweater', label: 'Sweater' },
    { value: 'royal', label: 'Royal outfit' },
    { value: 'ninja', label: 'Ninja outfit' },
    { value: 'gaming', label: 'Gaming outfit' },
    { value: 'space', label: 'Space suit' },
    { value: 'casual', label: 'Casual outfit' },
  ],
  visualStyles: [
    { value: '3d-cartoon', label: '3D Cartoon' },
    { value: 'anime', label: 'Anime' },
    { value: 'soft-cute', label: 'Soft & Cute' },
    { value: 'fantasy', label: 'Fantasy' },
    { value: 'modern-illustration', label: 'Modern Illustration' },
    { value: 'cyber', label: 'Cyber' },
  ],
};

const all = (values: { value: string }[]) => values.map(({ value }) => value);

const baseAppearance: CloneAvatarAppearance = {
  avatarId: 'smart-cat',
  baseColor: '#94a3b8',
  accentColor: '#22d3ee',
  eyeColor: '#38bdf8',
  eyeStyle: 'normal',
  earStyle: 'pointed',
  accessory: 'glasses',
  expression: 'curious',
  backgroundStyle: 'glow',
  pattern: 'dots',
  clothing: 'hoodie',
  visualStyle: 'cyber',
};

const commonSupport: AvatarSupport = {
  baseColors: all(options.baseColors),
  accentColors: all(options.accentColors),
  eyeColors: all(options.eyeColors),
  eyeStyles: all(options.eyeStyles),
  earStyles: all(options.earStyles),
  accessories: all(options.accessories),
  expressions: all(options.expressions),
  backgroundStyles: all(options.backgroundStyles),
  patterns: all(options.patterns),
  clothing: ['none', 'casual', 'hoodie'],
  visualStyles: ['3d-cartoon', 'modern-illustration'],
};

function createAvatar(
  id: string,
  name: string,
  category: string,
  description: string,
  defaults: Partial<CloneAvatarAppearance>,
  support: Partial<AvatarSupport> = {},
) {
  return {
    id,
    name,
    category,
    description,
    defaults: { ...baseAppearance, avatarId: id, ...defaults },
    supported: { ...commonSupport, ...support },
  };
}

export const CLONE_AVATARS = [
  createAvatar(
    'smart-cat',
    'Smart Cat',
    'Main Collection',
    'A clever, tech-loving companion.',
    {
      baseColor: '#94a3b8',
      accentColor: '#22d3ee',
      eyeColor: '#38bdf8',
      accessory: 'glasses',
      clothing: 'hoodie',
      expression: 'curious',
      visualStyle: 'modern-illustration',
      backgroundStyle: 'glow',
      pattern: 'dots',
    },
    { clothing: ['none', 'hoodie', 'jacket', 'casual'] },
  ),
  createAvatar(
    'creative-kitty',
    'Creative Kitty',
    'Main Collection',
    'Colorful, expressive, and full of ideas.',
    {
      baseColor: '#f9a8d4',
      accentColor: '#a78bfa',
      eyeColor: '#a78bfa',
      accessory: 'beret',
      clothing: 'sweater',
      expression: 'excited',
      visualStyle: 'soft-cute',
      backgroundStyle: 'gradient',
      pattern: 'waves',
    },
    {
      accessories: [...commonSupport.accessories, 'beret'],
      clothing: ['none', 'sweater', 'casual', 'hoodie'],
      visualStyles: ['soft-cute', 'anime', 'modern-illustration'],
    },
  ),
  createAvatar(
    'gaming-cat',
    'Gaming Cat',
    'Main Collection',
    'Ready for one more round.',
    {
      baseColor: '#1f2937',
      accentColor: '#34d399',
      eyeColor: '#4ade80',
      accessory: 'headphones',
      clothing: 'gaming',
      expression: 'cool',
      visualStyle: 'cyber',
      backgroundStyle: 'glow',
      pattern: 'dots',
    },
    {
      clothing: ['none', 'gaming', 'hoodie', 'jacket'],
      visualStyles: ['3d-cartoon', 'anime', 'modern-illustration', 'cyber'],
    },
  ),
  createAvatar(
    'chill-cat',
    'Chill Cat',
    'Main Collection',
    'Soft colors and a relaxed mood.',
    {
      baseColor: '#fef3c7',
      accentColor: '#4f9fff',
      eyeColor: '#38bdf8',
      accessory: 'none',
      clothing: 'sweater',
      expression: 'sleepy',
      visualStyle: 'soft-cute',
      backgroundStyle: 'gradient',
      pattern: 'waves',
      earStyle: 'rounded',
    },
    {
      clothing: ['none', 'sweater', 'casual'],
      visualStyles: ['soft-cute', '3d-cartoon'],
    },
  ),
  createAvatar(
    'ninja-cat',
    'Ninja Cat',
    'Main Collection',
    'Quiet paws, bold spirit.',
    {
      baseColor: '#334155',
      accentColor: '#f87171',
      eyeColor: '#fbbf24',
      accessory: 'ninja-mask',
      clothing: 'ninja',
      expression: 'serious',
      visualStyle: 'anime',
      backgroundStyle: 'dark',
      pattern: 'none',
      earStyle: 'pointed',
    },
    {
      clothing: ['none', 'ninja', 'jacket'],
      visualStyles: ['anime', '3d-cartoon', 'modern-illustration'],
    },
  ),
  createAvatar(
    'space-cat',
    'Space Cat',
    'Main Collection',
    'An explorer with stars in their eyes.',
    {
      baseColor: '#f8fafc',
      accentColor: '#a78bfa',
      eyeColor: '#a78bfa',
      accessory: 'space-helmet',
      clothing: 'space',
      expression: 'confident',
      visualStyle: 'fantasy',
      backgroundStyle: 'dark',
      pattern: 'stars',
    },
    {
      clothing: ['none', 'space', 'jacket'],
      visualStyles: ['fantasy', '3d-cartoon', 'anime'],
    },
  ),
  createAvatar(
    'royal-cat',
    'Royal Cat',
    'Main Collection',
    'A regal look with a little sparkle.',
    {
      baseColor: '#fef3c7',
      accentColor: '#fbbf24',
      eyeColor: '#92400e',
      accessory: 'crown',
      clothing: 'royal',
      expression: 'confident',
      visualStyle: 'fantasy',
      backgroundStyle: 'gradient',
      pattern: 'stars',
    },
    {
      clothing: ['none', 'royal', 'jacket'],
      visualStyles: ['fantasy', '3d-cartoon', 'modern-illustration'],
    },
  ),
  createAvatar(
    'dreamy-kitty',
    'Dreamy Kitty',
    'Main Collection',
    'Pastel fur, flowers, and a touch of magic.',
    {
      baseColor: '#f9a8d4',
      accentColor: '#a78bfa',
      eyeColor: '#38bdf8',
      accessory: 'flower',
      clothing: 'sweater',
      expression: 'happy',
      visualStyle: 'soft-cute',
      backgroundStyle: 'glow',
      pattern: 'stars',
      earStyle: 'fluffy',
    },
    {
      accessories: [...commonSupport.accessories, 'flower'],
      clothing: ['none', 'sweater', 'casual'],
      visualStyles: ['soft-cute', 'fantasy', 'anime'],
    },
  ),
  createAvatar(
    'anime-cat',
    'Anime Cat',
    'Anime Cats',
    'Expressive eyes and an energetic pose.',
    {
      baseColor: '#f8fafc',
      accentColor: '#e879f9',
      eyeColor: '#38bdf8',
      eyeStyle: 'star',
      accessory: 'bow',
      clothing: 'jacket',
      expression: 'excited',
      visualStyle: 'anime',
      backgroundStyle: 'gradient',
      pattern: 'stars',
    },
    {
      clothing: ['none', 'jacket', 'casual'],
      visualStyles: ['anime', 'soft-cute'],
    },
  ),
  createAvatar(
    'cartoon-cat',
    'Cartoon Cat',
    'Cartoon Cats',
    'A bright, classic cartoon companion.',
    {
      baseColor: '#fb923c',
      accentColor: '#4f9fff',
      eyeColor: '#4ade80',
      accessory: 'sunglasses',
      clothing: 'casual',
      expression: 'mischief',
      visualStyle: '3d-cartoon',
      backgroundStyle: 'solid',
      pattern: 'dots',
    },
    { visualStyles: ['3d-cartoon', 'modern-illustration'] },
  ),
  createAvatar(
    'cute-kitten',
    'Cute Kitten',
    'Cute Kittens',
    'Tiny paws, round ears, big curiosity.',
    {
      baseColor: '#fef3c7',
      accentColor: '#f9a8d4',
      eyeColor: '#4ade80',
      accessory: 'bow',
      clothing: 'none',
      expression: 'happy',
      visualStyle: 'soft-cute',
      backgroundStyle: 'glow',
      pattern: 'dots',
      earStyle: 'rounded',
    },
    { visualStyles: ['soft-cute', '3d-cartoon'] },
  ),
  createAvatar(
    'fantasy-cat',
    'Fantasy Cat',
    'Fantasy Cats',
    'A magical friend from another world.',
    {
      baseColor: '#a78bfa',
      accentColor: '#22d3ee',
      eyeColor: '#fbbf24',
      accessory: 'halo',
      clothing: 'royal',
      expression: 'curious',
      visualStyle: 'fantasy',
      backgroundStyle: 'glow',
      pattern: 'stars',
      earStyle: 'fluffy',
    },
    {
      clothing: ['none', 'royal', 'casual'],
      visualStyles: ['fantasy', 'anime', 'soft-cute'],
    },
  ),
  createAvatar(
    'cyber-cat',
    'Cyber Cat',
    'Cyber Cats',
    'Neon accents for a future-facing feline.',
    {
      baseColor: '#1f2937',
      accentColor: '#22d3ee',
      eyeColor: '#4ade80',
      accessory: 'glasses',
      clothing: 'jacket',
      expression: 'cool',
      visualStyle: 'cyber',
      backgroundStyle: 'glow',
      pattern: 'waves',
    },
    {
      clothing: ['none', 'jacket', 'casual', 'hoodie'],
      visualStyles: ['cyber', 'anime', 'modern-illustration'],
    },
  ),
  createAvatar(
    'minimalist-cat',
    'Minimalist Cat',
    'Minimalist Cats',
    'A clean silhouette with simple details.',
    {
      baseColor: '#f8fafc',
      accentColor: '#94a3b8',
      eyeColor: '#1f2937',
      accessory: 'none',
      clothing: 'none',
      expression: 'serious',
      visualStyle: 'modern-illustration',
      backgroundStyle: 'solid',
      pattern: 'none',
    },
    {
      accessories: ['none', 'glasses', 'tie', 'necklace'],
      clothing: ['none', 'casual', 'sweater'],
      visualStyles: ['modern-illustration'],
    },
  ),
  createAvatar(
    'seasonal-cat',
    'Seasonal Cat',
    'Seasonal Cats',
    'A cozy seasonal look you can restyle anytime.',
    {
      baseColor: '#fb923c',
      accentColor: '#34d399',
      eyeColor: '#92400e',
      accessory: 'scarf',
      clothing: 'sweater',
      expression: 'happy',
      visualStyle: 'soft-cute',
      backgroundStyle: 'gradient',
      pattern: 'waves',
    },
    {
      accessories: [...commonSupport.accessories, 'scarf'],
      clothing: ['none', 'sweater', 'hoodie', 'casual'],
      visualStyles: ['soft-cute', '3d-cartoon'],
    },
  ),
  createAvatar(
    'funny-cat',
    'Funny Cat',
    'Funny Cats',
    'A playful face for a playful personality.',
    {
      baseColor: '#f97316',
      accentColor: '#fbbf24',
      eyeColor: '#38bdf8',
      accessory: 'hat',
      clothing: 'casual',
      expression: 'mischief',
      visualStyle: '3d-cartoon',
      backgroundStyle: 'solid',
      pattern: 'dots',
      earStyle: 'folded',
    },
    { visualStyles: ['3d-cartoon', 'soft-cute'] },
  ),
  createAvatar(
    'professional-cat',
    'Professional Cat',
    'Professional Cats',
    'A polished look for focused conversations.',
    {
      baseColor: '#94a3b8',
      accentColor: '#4f9fff',
      eyeColor: '#1f2937',
      accessory: 'glasses',
      clothing: 'jacket',
      expression: 'confident',
      visualStyle: 'modern-illustration',
      backgroundStyle: 'dark',
      pattern: 'none',
    },
    {
      accessories: ['none', 'glasses', 'tie'],
      clothing: ['none', 'jacket', 'sweater', 'casual'],
      visualStyles: ['modern-illustration', '3d-cartoon'],
    },
  ),
];

export const DEFAULT_CLONE_AVATAR: CloneAvatarAppearance =
  CLONE_AVATARS[0].defaults as CloneAvatarAppearance;

const categoryOptions = [
  { value: 'All', label: 'All styles' },
  ...Array.from(new Set(CLONE_AVATARS.map(({ category }) => category))).map(
    (category) => ({ value: category, label: category }),
  ),
];

export const CLONE_AVATAR_CATALOG = {
  avatars: CLONE_AVATARS,
  categories: categoryOptions,
  options,
  defaultAppearance: DEFAULT_CLONE_AVATAR,
};

const appearanceKeys: Array<keyof CloneAvatarAppearance> = [
  'baseColor',
  'accentColor',
  'eyeColor',
  'eyeStyle',
  'earStyle',
  'accessory',
  'expression',
  'backgroundStyle',
  'pattern',
  'clothing',
  'visualStyle',
];

const supportKeys: Record<
  Exclude<keyof CloneAvatarAppearance, 'avatarId'>,
  keyof AvatarSupport
> = {
  baseColor: 'baseColors',
  accentColor: 'accentColors',
  eyeColor: 'eyeColors',
  eyeStyle: 'eyeStyles',
  earStyle: 'earStyles',
  accessory: 'accessories',
  expression: 'expressions',
  backgroundStyle: 'backgroundStyles',
  pattern: 'patterns',
  clothing: 'clothing',
  visualStyle: 'visualStyles',
};

export function validateCloneAvatarAppearance(
  value: unknown,
): CloneAvatarAppearance {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('Appearance must be an object.');
  }

  const raw = value as Record<string, unknown>;
  const avatarId =
    typeof raw.avatarId === 'string'
      ? raw.avatarId
      : DEFAULT_CLONE_AVATAR.avatarId;
  const avatar = CLONE_AVATARS.find((item) => item.id === avatarId);

  if (!avatar) {
    throw new BadRequestException('Choose an available Clone avatar.');
  }

  const normalized = {
    ...DEFAULT_CLONE_AVATAR,
    ...avatar.defaults,
    ...raw,
    avatarId,
  } as CloneAvatarAppearance;

  for (const key of appearanceKeys) {
    const optionKey = supportKeys[key];
    if (
      typeof normalized[key] !== 'string' ||
      !avatar.supported[optionKey].includes(normalized[key])
    ) {
      throw new BadRequestException(
        `The selected avatar does not support ${key}.`,
      );
    }
  }

  return {
    avatarId,
    baseColor: normalized.baseColor,
    accentColor: normalized.accentColor,
    eyeColor: normalized.eyeColor,
    eyeStyle: normalized.eyeStyle,
    earStyle: normalized.earStyle,
    accessory: normalized.accessory,
    expression: normalized.expression,
    backgroundStyle: normalized.backgroundStyle,
    pattern: normalized.pattern,
    clothing: normalized.clothing,
    visualStyle: normalized.visualStyle,
  };
}
