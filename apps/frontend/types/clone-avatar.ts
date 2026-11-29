export interface CloneAvatarConfig {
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

export interface CloneAvatarOption {
  value: string;
  label: string;
  emoji?: string;
}

export interface CloneAvatarSupports {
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
}

export interface CloneAvatarCatalogEntry {
  id: string;
  name: string;
  category: string;
  description: string;
  defaults: CloneAvatarConfig;
  supported: CloneAvatarSupports;
}

export interface CloneAvatarCatalog {
  avatars: CloneAvatarCatalogEntry[];
  categories: CloneAvatarOption[];
  options: {
    baseColors: CloneAvatarOption[];
    accentColors: CloneAvatarOption[];
    eyeColors: CloneAvatarOption[];
    eyeStyles: CloneAvatarOption[];
    earStyles: CloneAvatarOption[];
    accessories: CloneAvatarOption[];
    expressions: CloneAvatarOption[];
    backgroundStyles: CloneAvatarOption[];
    patterns: CloneAvatarOption[];
    clothing: CloneAvatarOption[];
    visualStyles: CloneAvatarOption[];
  };
  defaultAppearance: CloneAvatarConfig;
}

export interface CloneAvatarResponse {
  cloneId: string;
  name: string;
  appearance: CloneAvatarConfig;
  updatedAt: string;
}
