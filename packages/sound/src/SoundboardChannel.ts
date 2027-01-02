import { ISoundboardPlayOptions } from '@octane/api';
import { OctaneLogger } from '@octane/utils';
import { setAudioVolume } from './AudioVolume';
import { SoundElement, createSound } from './ShortSound';

type AudioFactory = (url: string) => SoundElement;

interface SoundboardVoice
{
    audio: SoundElement;
    group: string;
    gain: number;
    /** Cut off by another pad, a stop or leaving the room: the browser reports that as a failed play. */
    isCut: boolean;
}

export class SoundboardChannel
{
    public static readonly DEFAULT_VOICES = 3;

    private _voices: SoundboardVoice[] = [];
    private readonly _maxVoices: number;

    constructor(private readonly _createAudio: AudioFactory = createSound, maxVoices: number = SoundboardChannel.DEFAULT_VOICES)
    {
        this._maxVoices = Math.max(1, Math.floor(maxVoices));
    }

    /** Answers false only when the sound itself could not be played, not when something else cut it off. */
    public async play(url: string, volume: number, options: ISoundboardPlayOptions = {}): Promise<boolean>
    {
        if(!SoundboardChannel.isSafeUrl(url)) return false;

        const group = options.group?.trim() ?? '';

        if(group) for(const voice of this._voices.filter(candidate => candidate.group === group)) this.cut(voice);

        while(this._voices.length >= this._maxVoices) this.cut(this._voices[0]);

        const audio = this._createAudio(url.trim());
        const voice: SoundboardVoice = { audio, group, gain: SoundboardChannel.clampGain(options.gain), isCut: false };
        let hasFailed = false;

        setAudioVolume(audio, SoundboardChannel.levelOf(volume, voice.gain));
        audio.currentTime = 0;
        audio.onended = () => this.release(voice);
        audio.onerror = () =>
        {
            hasFailed = true;
            this.release(voice);
        };
        this._voices.push(voice);

        try
        {
            await audio.play();

            return !hasFailed;
        }
        catch (error)
        {
            if(voice.isCut) return true;

            OctaneLogger.error(error);
            this.release(voice);

            return false;
        }
    }

    public setVolume(volume: number): void
    {
        for(const voice of this._voices) setAudioVolume(voice.audio, SoundboardChannel.levelOf(volume, voice.gain));
    }

    public stop(): void
    {
        for(const voice of [...this._voices]) this.cut(voice);
    }

    private cut(voice: SoundboardVoice): void
    {
        voice.isCut = true;
        this.release(voice);
    }

    private release(voice: SoundboardVoice): void
    {
        const index = this._voices.indexOf(voice);

        if(index >= 0) this._voices.splice(index, 1);

        this.disposeAudio(voice.audio);
    }

    private disposeAudio(audio: SoundElement): void
    {
        audio.onended = null;
        audio.onerror = null;

        try
        {
            audio.pause();
            audio.currentTime = 0;
            audio.removeAttribute('src');
            audio.load();
        }
        catch (error)
        {
            OctaneLogger.error(error);
        }
    }

    private static levelOf(volume: number, gain: number): number
    {
        return SoundboardChannel.clampVolume(volume) * gain;
    }

    private static clampVolume(volume: number): number
    {
        return Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.8));
    }

    private static clampGain(gain: number | undefined): number
    {
        return Math.max(0, Math.min(1, ((typeof gain === 'number') && Number.isFinite(gain)) ? gain : 1));
    }

    private static isSafeUrl(url: string): boolean
    {
        if(!url?.trim()) return false;

        try
        {
            const parsed = new URL(url.trim(), 'https://octane.invalid');

            return (parsed.protocol === 'http:') || (parsed.protocol === 'https:');
        }
        catch
        {
            return false;
        }
    }
}
