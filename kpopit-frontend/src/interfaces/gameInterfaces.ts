import type { CardGranted } from './albumInterfaces';

export interface GameData {
  answer_id: number;
  categories: string[];
  server_date: string;

  /* Hints */
  member_count?: number;
  groups?: string[];
  /** Idol has no active group; `groups` holds her most recent past one */
  is_former_group?: boolean;
}

export interface IdolListItem {
  id: number;
  artist_name: string;
  image_path: string;
  image_version: string;
  gender: string;
  nationality: string[];
  idol_debut_year: number;
  birth_date: string;
  height: number;
  position: string[];
  member_count?: number;
  groups: string[];
  all_groups?: string[];
  active_group?: string | null;
  companies: string[];
  blur_image_path?: string | null;
  blur_image_version?: string | null;
  /** Only while the inkit flag is on: InkIt can draw her (she has an InkIt photo). */
  has_inkit_photo?: boolean;
}

export interface FeedbackItem {
  status: string;
  correct_items?: string[];
  incorrect_items?: string[];
}

export interface FeedbackData {
  artist_name: FeedbackItem;
  gender: FeedbackItem;
  idol_debut_year: FeedbackItem;
  birth_date: FeedbackItem;
  height: FeedbackItem;
  member_count: FeedbackItem;
  nationality: FeedbackItem;
  groups: FeedbackItem;
  position: FeedbackItem;
  companies: FeedbackItem;
}

export interface GuessedIdolData {
  idol_id: number;
  artist_name: string;
  gender: string;
  nationality: string[];
  groups: string[];
  active_group?: string | null;
  idol_debut_year: number;
  birth_date: string;
  height: number;
  position: string[];
  companies: string[];
  image_path: string;
  image_version: string;
  member_count?: number;
  blur_image_path?: string | null;
  blur_image_version?: string | null;
}

export interface GuessResponse<T = FeedbackData> {
  guess_correct: boolean;
  feedback: T;
  guessed_idol_data: GuessedIdolData;
  card_granted?: CardGranted;
}

// Export guess idol api instance (entire idol career)
export interface GuessPayload {
    guessed_idol_id: number;
    answer_id: number;
    game_date?: string;
}

export interface UserTokenData {
  user_token: string;
  current_attempt: number;
}

export interface CompleteGuessRequest extends GuessPayload, UserTokenData {}

export interface CompleteGuessTrafficRequest extends CompleteGuessRequest {
  utm_source?: string;
  referrer?: string;
}

// With the calendar on, a player who didn't finish yesterday gets only the date and these flags.
export interface YesterdayLocked {
  locked: true;
  play_in_calendar: true;
  yesterdays_pick_date: string;
  /** Day N of the mode, for the calendar link. */
  day_number: number | null;
}

export interface YesterdayIdolPick {
  locked?: false;
  past_idol_id: number;
  yesterdays_pick_date: string;
  artist_name: string;
  groups: string[];
  image_path: string;
  image_version: string;
}

export interface YesterdayAlbumPick {
  locked?: false;
  past_album_id: number;
  yesterdays_pick_date: string;
  album_name: string;
  cover_path: string;
  artist: string;
}

/** A past day won from the calendar: its victory card shows the day and its XP instead of the
 *  live ranking, and leads back to the calendar instead of a countdown. */
export interface CalendarVictoryDay {
  date: string;
  dayNumber: number | null;
  xp: number | null;
}

export type YesterdayIdol = YesterdayIdolPick | YesterdayLocked;

export type YesterdayAlbum = YesterdayAlbumPick | YesterdayLocked;

export interface ResetTimer {
  hours: number;
  minutes: number;
  seconds: number;
  total_seconds: number;
  next_reset: string;
}

export interface Users {
  id: number;
  token: string;
  created_at: string;
}

export interface UserStats {
  current_streak: number;
  max_streak: number;
  wins_count: number;
  average_guesses: number;
  one_shot_wins: number;
}

export interface AddIdolRequest {
  id?: number;
  artist_name: string;
  real_name?: string;
  gender?: string;
  debut_year?: number;
  nationality?: string[];
  birth_date?: string;
  height?: number;
  position?: string[];
  image_path?: string;
  image_version?: string;
  is_published?: number;
}

export interface DailyUserCount {
  user_count: number;
}

export interface GeneratedCodes {
  transfer_code: string;
  expires_at: string;
}

export interface RedeemUserToken {
  user_token: string;
}

export interface BlurryGameData extends GameData {
  blur_image_path: string;
  blur_image_version: string;
}

// Specific interface for Idols Page
export interface IdolsPageData extends Pick<IdolListItem,
  "id" | "artist_name" | "image_path" | "image_version" > {

    // New fields specifically for the idols page
    "company_id": number;
    "company_name": string;
    "group_id": number | null;
    "group_name": string | null;
    "is_former_group": boolean;
    "is_published": boolean;
    "all_groups": string;
    /** Comma-separated, e.g. "South Korean, American". */
    "nationality": string | null;
  }
  
export interface IdolsPageIdolInfo extends Pick<IdolListItem,
  "artist_name" | "image_path" | "image_version" | "gender" | "nationality" | "idol_debut_year" | "birth_date" | "height" | "position" | "member_count"> {

    "idol_id": number;
  } 

export interface GameModes {
  Classic: boolean;
  Blurry: boolean;
}

export interface Company {
  name: string;
  parent_company_id: number | null;
  role: string;
}

export interface CareerHistory {
  group_name: string;
  start_year: number;
  end_year: number | null;
  is_active: boolean;
}
  
export interface IdolProfileData {
  idol_profile: {
    idol_id: number;
    artist_name: string;
    real_name: string;
    birth_date: string;
    height: number;
    nationality: string;
    position: string;
    image_path: string;
    image_version: string;
  };
  idol_career: {
    fandom_name: string | null;
    group_name: string | null;
    group_hangul?: string | null;
    is_former_group: boolean;
    idol_debut_year: number;
    group_companies: Company[];
    idol_companies: Company[];
    idol_career: CareerHistory[];
  };
  game_info: {
    game_modes_available: GameModes;
  };
}

export interface ClassicGameState {
  today_guesses_details?: GuessResponse[];
  guessed_idols?: string[];
  game_complete?: boolean;
  game_won?: boolean;
  hints_revealed?: { hint1?: boolean; hint2?: boolean };
  show_hints?: { hint1?: boolean; hint2?: boolean };
  colorize_hints?: { hint1?: boolean; hint2?: boolean };
  animated_idols?: unknown[];
  game_date?: string;
}

export interface BlurryGameState {
  blurry_guesses_details?: GuessResponse<Partial<FeedbackData>>[];
  guessed_idols?: string[];
  game_complete?: boolean;
  game_won?: boolean;
  game_date?: string;
}

export interface PixelatedGameData {
  answer_id: number;
  group_name: string;
  cover_path: string;
  palette: string[];
  type: string;
  release_year: number;
  server_date: string;
}

export interface AlbumSearchResult {
  id: number;
  name: string;
  group_name: string;
  cover_path: string;
  type: string;
  release_year: number;
}

export interface PixelatedGuessPayload {
  album_id: number;
  current_attempt: number;   // 1-based; attempts + 1
  game_date: string;
  user_token: string;
}

export interface PixelatedGuessDetail {
  album_id: number;
  album_name: string;
  group_name: string;
  cover_path: string;
  guess_correct: boolean;
}

export interface PixelatedGameState {
  pixelated_guesses_details?: PixelatedGuessDetail[];
  guessed_albums?: string[];
  game_complete?: boolean;
  game_won?: boolean;
  game_date?: string;
}

export interface RestoreSessionResponse {
  classic: ClassicGameState | null;
  blurry: BlurryGameState | null;
  pixelated: PixelatedGameState | null;
  /** Only while the inkit flag is on. */
  inkit?: InkItGame | null;
  server_date: string;
}

// /albums and /albums/:id/:slug (published albums only).
export interface AlbumsPageItem {
  id: number;
  name: string;
  type: string;
  language: string | null;
  cover_path: string;
  release_year: number;
  group_id: number;
  soloist_id: number | null;
  artist_name: string;
}

export interface AlbumDiscographyItem {
  id: number;
  name: string;
  type: string;
  language: string | null;
  cover_path: string;
  release_year: number;
}

export interface AlbumPageData {
  id: number;
  name: string;
  type: string;
  language: string | null;
  cover_path: string;
  palette: unknown;
  release_date: string;
  artist: {
    name: string;
    group_id: number;
    soloist_id: number | null;
    is_soloist: boolean;
    hangul_name: string | null;
    debut_year: number | null;
    generation: number | null;
    member_count: number | null;
    fandom_name: string | null;
  };
  discography: AlbumDiscographyItem[];
}

// InkIt (/api/game/inkit/*): the files the caller's round unlocks (opaque paths) and their own game.
/** Stored paths only: the pencil always, the pen from round 3, the photo from round 5 or the win. */
export interface InkItFiles {
  version: string;
  pencil: string;
  pen?: string;
  photo?: string;
}

export interface InkItGuess {
  idol_id: number;
  artist_name: string;
  image_path: string | null;
  image_version: string | null;
  correct: boolean;
}

/** Sent only once the caller won the day. */
export interface InkItAnswer {
  idol_id: number;
  artist_name: string;
  image_path: string | null;
  image_version: string | null;
  groups: string[];
}

export interface InkItGame {
  /** Unlocked at this game's round (null on a game built locally before the first guess). */
  files: InkItFiles | null;
  inkit_guesses: InkItGuess[];
  guesses_count: number;
  game_complete: boolean;
  game_won: boolean;
  game_date: string;
  /** Round hint 1 "More ink" was used in, or null. */
  hint_ink_guess: number | null;
  /** The drawing saved with the last guess (base64). */
  draft: string | null;
  /** Hint 2: the answer's groups, from round 8. */
  group_hint: string[] | null;
  answer: InkItAnswer | null;
}

/** SHA-256 of `${salt}:${answer id}`: shows a guess at once, before the server confirms it. */
export interface AnswerCheck {
  salt: string;
  hash: string;
}

export interface InkItDay {
  files: InkItFiles;
  answer_check?: AnswerCheck;
  day_number: number | null;
  game: InkItGame | null;
  server_date: string;
}

export interface InkItCalendarDay {
  challenge_date: string;
  is_today: boolean;
  day_number: number | null;
  status: CalendarStatus;
  puzzle: { files: InkItFiles; answer_check?: AnswerCheck };
  game: InkItGame | null;
  /** The game's XP, once the caller finished the day. */
  xp: number | null;
}

export interface InkItGuessResult {
  /** Everything unlocked after this guess. */
  files: InkItFiles | null;
  guess_correct: boolean;
  guessed_idol_data: Omit<InkItGuess, "correct">;
  guesses_count: number;
  group_hint: string[] | null;
  answer: InkItAnswer | null;
  card_granted: CardGranted | null;
}

// The calendar (/api/calendar/*): past challenge days per mode.
/** "inkit" only exists in the API's answers while its flag is on. */
export type CalendarMode = "classic" | "blurry" | "pixelated" | "inkit";
export type CalendarStatus = "not_played" | "in_progress" | "won_live" | "won_calendar";

export interface CalendarTimelineDay {
  date: string;
  status: CalendarStatus;
  /** Guesses made that day. */
  guesses: number;
  /** The answer (picture, name) and the game's XP, only on days the caller finished. */
  image_path: string | null;
  answer_name: string | null;
  xp: number | null;
}

export type CalendarTimeline = Record<CalendarMode, CalendarTimelineDay[]>;

export interface CalendarGuessSummary {
  id: number;
  name: string;
  image_path: string | null;
  correct: boolean;
}

export interface CalendarDayData {
  challenge_date: string;
  is_today: boolean;
  day_number: number | null;
  mode: CalendarMode;
  status: CalendarStatus;
  /** What the day needs to be played (hints, blurred photo or pixelated cover). */
  puzzle: {
    answer_id?: number;
    answer_check?: AnswerCheck;
    member_count?: number | null;
    groups?: string[];
    is_former_group?: boolean;
    blur_image_path?: string | null;
    blur_image_version?: string | null;
    cover_path?: string;
    release_year?: number;
    group_name?: string;
    type?: string;
  };
  /** The caller's game so far, in the live pages' restore shape. */
  game: {
    today_guesses_details?: GuessResponse[];
    blurry_guesses_details?: GuessResponse<Partial<FeedbackData>>[];
    pixelated_guesses_details?: PixelatedGuessDetail[];
    game_complete?: boolean;
    /** InkIt: the answer (with her groups) once the caller won the day. */
    answer?: InkItAnswer | null;
  } | null;
  /** Only once the caller finished the day. */
  answer: { idol_id?: number; artist_name?: string; image_path?: string | null; album_id?: number; album_name?: string } | null;
  guesses: CalendarGuessSummary[] | null;
  xp: number | null;
}
