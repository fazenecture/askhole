import { isPlay, type IPlay } from './play';

const USER_KEY = 'askhole.userId';
const INTRO_KEY = 'askhole.introSeen';
const COACHING_KEY = 'askhole.coaching';
const playKey = ({ caseId }: ICaseKeyReqObj): string => `askhole.play.${caseId}`;

interface ICaseKeyReqObj {
  caseId: string;
}

/** Storage can be full, or blocked in private windows. The app then works, it just forgets. */
const read = ({ key }: { key: string }): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = ({ key, value }: { key: string; value: string | null }): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing useful to do.
  }
};

/** Anonymous, made by the API on the first case. Keeps a player's cases together. */
export const loadUserId = (): string | null => read({ key: USER_KEY });
export const saveUserId = ({ userId }: { userId: string | null }): void => write({ key: USER_KEY, value: userId });

export const loadIntroSeen = (): boolean => read({ key: INTRO_KEY }) === '1';
export const saveIntroSeen = (): void => write({ key: INTRO_KEY, value: '1' });

export const loadCoaching = (): boolean => read({ key: COACHING_KEY }) === '1';
export const saveCoaching = ({ on }: { on: boolean }): void => write({ key: COACHING_KEY, value: on ? '1' : '0' });

/** The API can't hand back a case in progress, so a refresh or a closed phone tab is restored from here. */
export const loadPlay = ({ caseId }: ICaseKeyReqObj): IPlay | null => {
  try {
    const value: unknown = JSON.parse(read({ key: playKey({ caseId }) }) ?? 'null');
    return isPlay(value) && value.caseId === caseId ? value : null;
  } catch {
    return null;
  }
};
export const savePlay = ({ play }: { play: IPlay }): void =>
  write({ key: playKey({ caseId: play.caseId }), value: JSON.stringify(play) });
export const clearPlay = ({ caseId }: ICaseKeyReqObj): void => write({ key: playKey({ caseId }), value: null });
