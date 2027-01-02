import { SoundElement } from './ShortSound';

/**
 * Sets how loud an audio element is, 0-1. An iPhone leaves the volume of an element to its own buttons and ignores the
 * number, so at 0 the element is muted as well: that one it does listen to.
 */
export const setAudioVolume = (audio: SoundElement, volume: number): void =>
{
    audio.volume = volume;
    audio.muted = (volume <= 0);
};
