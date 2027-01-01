import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OctaneSettingsEvent, OctaneSoundEvent } from '@octane/events';
import { SoundManager } from '../SoundManager';

vi.mock('../music/MusicController', () => ({
    MusicController: class
    {
        public init()
        {}
        public updateVolume()
        {}
    }
}));

const { config } = vi.hoisted((): { config: { url?: string } } => ({ config: { url: '/sounds/%sample%.mp3' } }));

vi.mock('@octane/configuration', () => ({ GetConfiguration: () => ({ getValue: () => config.url }) }));

class FakeAudio
{
    public static created: FakeAudio[] = [];

    public muted = false;
    public currentTime = 0;
    public onerror: (() => void) | null = null;
    public play = vi.fn(() => Promise.resolve());
    public pause = vi.fn();
    private _volume = 1;

    constructor(public src: string)
    {
        FakeAudio.created.push(this);
    }

    public get volume(): number
    {
        return this._volume;
    }

    /** As in a browser. */
    public set volume(volume: number)
    {
        if(!Number.isFinite(volume) || (volume < 0) || (volume > 1)) throw new TypeError('volume');

        this._volume = volume;
    }
}

const send = (manager: SoundManager, event: unknown) => (manager as unknown as { onEvent(event: unknown): void }).onEvent(event);
const play = (manager: SoundManager, code: string) => send(manager, new OctaneSoundEvent(OctaneSoundEvent.PLAY_SOUND, code));
const setSystemVolume = (manager: SoundManager, volume: number) =>
{
    const settings = new OctaneSettingsEvent();

    settings.volumeSystem = volume;
    settings.volumeFurni = 50;
    settings.volumeTrax = 50;
    send(manager, settings);
};

describe('the sounds of the client itself', () =>
{
    beforeEach(() =>
    {
        config.url = '/sounds/%sample%.mp3';
        FakeAudio.created = [];
        vi.stubGlobal('Audio', FakeAudio);
    });

    afterEach(() => vi.unstubAllGlobals());

    it('loads a sound again that failed to load', () =>
    {
        const manager = new SoundManager();

        play(manager, 'credits');
        play(manager, 'credits');
        expect(FakeAudio.created).toHaveLength(1);

        FakeAudio.created[0].onerror?.();
        play(manager, 'credits');
        expect(FakeAudio.created).toHaveLength(2);
        expect(FakeAudio.created[1].play).toHaveBeenCalledOnce();
    });

    it('plays on with a volume no element takes', () =>
    {
        const manager = new SoundManager();

        for(const [ volume, expected ] of [ [ 150, 1 ], [ -5, 0 ], [ NaN, 0 ] ] as const)
        {
            setSystemVolume(manager, volume);
            expect(() => play(manager, 'credits')).not.toThrow();
            expect(FakeAudio.created[0].volume).toBe(expected);
        }
    });

    it('is muted at 0, which an iPhone listens to', () =>
    {
        const manager = new SoundManager();

        setSystemVolume(manager, 0);
        play(manager, 'credits');
        expect(FakeAudio.created[0].muted).toBe(true);

        setSystemVolume(manager, 40);
        play(manager, 'credits');
        expect(FakeAudio.created[0].muted).toBe(false);
    });

    it('stays silent without an address for the sounds', () =>
    {
        config.url = undefined;

        expect(() => play(new SoundManager(), 'credits')).not.toThrow();
        expect(FakeAudio.created).toHaveLength(0);
    });
});
