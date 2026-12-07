/**
 * The scroll story on "/" (stage 3): five beats, each shown over a window of
 * scroll progress while the matching parts separate (see lib/explode-choreography.ts).
 * Content lives here, separate from layout, so copy changes never touch components.
 *
 * Stage 4: every claim describes something that is actually modelled in the
 * Blender scene / GLB (eternel-blender/scripts 02–05). No chronograph pushers or
 * subdials exist, so none are described; "Chronograph X" is only the model name.
 */
import type { WatchPartName } from '@/lib/watch-parts';

export interface StoryBeat {
  id: string;
  /** Scroll progress window (0–1) during which the text is on screen. */
  from: number;
  to: number;
  /** Small gold line above the headline. */
  kicker: string;
  headline: string;
  /** Optional second line, set smaller. */
  detail?: string;
  /** Which side of the watch the text sits on, on screens 768 px and wider. */
  side: 'left' | 'right' | 'center';
  /** Parts this beat talks about. */
  focus: WatchPartName[];
  cta?: { label: string; href: string };
  /** Glides down to the shop, right below the story. */
  shopCta?: string;
}

export const STORY: StoryBeat[] = [
  {
    id: 'hero',
    from: 0,
    to: 0.15,
    kicker: 'ÉTERNEL Chronograph X',
    headline: 'Precision Engineered in Black Titanium.',
    detail: 'A 41 mm black titanium case on a black leather strap.',
    side: 'left',
    focus: [],
  },
  {
    id: 'crystal',
    from: 0.2,
    to: 0.4,
    kicker: 'Crystal & Bezel',
    headline: 'Domed Sapphire Crystal',
    detail: 'over a polished black titanium bezel with an engraved minute scale.',
    side: 'right',
    focus: ['SapphireCrystal', 'TitaniumBezel'],
  },
  {
    id: 'dial',
    from: 0.45,
    to: 0.65,
    kicker: 'The Dial',
    headline: 'Deep Forest Green Lacquered Dial',
    detail:
      'Three champagne gold hands (hour, minute and seconds) over faceted champagne gold hour markers.',
    side: 'left',
    focus: ['WatchDial', 'HourMarkers', 'HourHand', 'MinuteHand', 'SecondHand'],
  },
  {
    id: 'movement',
    from: 0.7,
    to: 0.9,
    kicker: 'The Movement',
    headline: 'An Automatic Movement, Laid Open.',
    detail:
      'Balance wheel with blued hairspring, escapement, open-spoked gear train, half-moon automatic rotor and rhodium main plate, all visible through the exhibition caseback.',
    side: 'right',
    focus: [
      'MainMovementPlate',
      'GearTrain',
      'Escapement',
      'BalanceWheel',
      'BalanceCock',
      'AutomaticRotor',
    ],
  },
  {
    id: 'legacy',
    from: 0.9,
    to: 1,
    kicker: 'ÉTERNEL',
    headline: 'Timeless Horology.',
    // Stage 4: in the clear column left of the reassembled watch on desktop,
    // not centred over the lower strap.
    side: 'left',
    focus: [],
    cta: { label: 'Open 3D Inspector', href: '/viewer' },
    shopCta: 'Shop the watches',
  },
];
