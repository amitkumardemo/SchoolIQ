export interface MasterBirthdayCatalogSeed {
  code: string;
  name: string;
  description: string;
  recipientScope: 'STUDENT' | 'STAFF';
  themeKey: string;
  categoryLabel: string;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  sortOrder: number;
  isSystem: boolean;
  isActive: boolean;
}

export const MASTER_BIRTHDAY_CATALOG: MasterBirthdayCatalogSeed[] = [
  {
    code: 'MASTER_JUNIOR_CARTOON',
    name: 'Junior Cartoon Celebration',
    description:
      'Clean placeholder portrait theme with sky-blue clouds, cartoon kids, balloons, reserved white school logo crest & soft photo frame for Balvatika & Classes 1–5.',
    recipientScope: 'STUDENT',
    themeKey: 'MASTER_JUNIOR_CARTOON',
    categoryLabel: 'Balvatika & Classes 1–5',
    orientation: 'PORTRAIT',
    sortOrder: 1,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'MASTER_ROYAL_BLUE_GOLD',
    name: 'Royal Blue & Gold Senior',
    description:
      'Clean placeholder navy & Art-Deco gold portrait design with reserved logo zone, double-gold photo ring & golden balloons for Classes 6–12.',
    recipientScope: 'STUDENT',
    themeKey: 'MASTER_ROYAL_BLUE_GOLD',
    categoryLabel: 'Classes 6–12',
    orientation: 'PORTRAIT',
    sortOrder: 2,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'MASTER_ROYAL_PURPLE',
    name: 'Royal Purple Celebration',
    description:
      'Clean placeholder baroque royal-purple & rose filigree portrait theme with ornate gold oval photo frame & reserved crest circle for Senior wings.',
    recipientScope: 'STUDENT',
    themeKey: 'MASTER_ROYAL_PURPLE',
    categoryLabel: 'Senior Alternative',
    orientation: 'PORTRAIT',
    sortOrder: 3,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'MASTER_SCHOOL_HERITAGE',
    name: 'School Celebration Landscape',
    description:
      'Clean placeholder ivory, navy & gold ribbon horizontal card with tall portrait frame, floral cake & reserved crest circle for any class.',
    recipientScope: 'STUDENT',
    themeKey: 'MASTER_SCHOOL_HERITAGE',
    categoryLabel: 'All Classes (Landscape)',
    orientation: 'LANDSCAPE',
    sortOrder: 4,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'MASTER_STAFF_HERITAGE',
    name: 'Staff Heritage Landscape',
    description:
      'Dedicated clean placeholder executive ivory, navy & gold horizontal celebration card dynamically populated with staff photo & designation.',
    recipientScope: 'STAFF',
    themeKey: 'MASTER_STAFF_HERITAGE',
    categoryLabel: 'Teachers & Staff',
    orientation: 'LANDSCAPE',
    sortOrder: 1,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'JUNIOR_CARTOON_SVG',
    name: 'Junior Cartoon Meadow (Classic)',
    description:
      'Dynamic vector sky-blue meadow, cartoon kids, golden crown circular frame & colorful gift cake (classic landscape placeholder).',
    recipientScope: 'STUDENT',
    themeKey: 'JUNIOR_CARTOON_SVG',
    categoryLabel: 'Primary (Classic Vector)',
    orientation: 'LANDSCAPE',
    sortOrder: 5,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'ROYAL_BLUE_GOLD_SVG',
    name: 'Royal Blue Laurel Crown (Classic)',
    description:
      'Dynamic vector deep navy & metallic gold laurel-wreath crown frame, curved gold ribbon & cake (classic landscape placeholder).',
    recipientScope: 'STUDENT',
    themeKey: 'ROYAL_BLUE_GOLD_SVG',
    categoryLabel: 'Senior (Classic Vector)',
    orientation: 'LANDSCAPE',
    sortOrder: 6,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'ROYAL_PURPLE_SVG',
    name: 'Royal Purple Crown (Classic)',
    description:
      'Dynamic vector deep purple & gold laurel crown frame, purple-gold ribbon & cake (classic landscape placeholder).',
    recipientScope: 'STUDENT',
    themeKey: 'ROYAL_PURPLE_SVG',
    categoryLabel: 'Senior Purple (Classic Vector)',
    orientation: 'LANDSCAPE',
    sortOrder: 7,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'SCHOOL_CLASSIC_SVG',
    name: 'School Heritage Bow (Classic)',
    description:
      'Dynamic vector white, navy & gold bordered landscape card with satin bow, 2-tier cake & dynamic school footer bar.',
    recipientScope: 'STUDENT',
    themeKey: 'SCHOOL_CLASSIC_SVG',
    categoryLabel: 'Classic White & Navy',
    orientation: 'LANDSCAPE',
    sortOrder: 8,
    isSystem: true,
    isActive: true,
  },
  {
    code: 'STAFF_ROYAL_SVG',
    name: 'Staff Royal Navy Crown (Classic)',
    description:
      'Dedicated dynamic vector executive navy & gold crown landscape card for teachers & school staff.',
    recipientScope: 'STAFF',
    themeKey: 'STAFF_ROYAL_SVG',
    categoryLabel: 'Staff (Classic Vector)',
    orientation: 'LANDSCAPE',
    sortOrder: 2,
    isSystem: true,
    isActive: true,
  },
];
