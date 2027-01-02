import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MusicAudio, MusicSample, MusicVoice } from '../music/MusicAudio';
import { WIRED_SAMPLE_MAX_CACHED, WIRED_SAMPLE_MAX_CONCURRENT, WIRED_SAMPLE_REPEAT_MS, WIRED_SAMPLE_RETRY_MS, WiredSamplePlayer, getWiredSampleUrl, isWiredSampleId } from './WiredSamplePlayer';

/** An audio output that loads instantly and counts what it plays; no network. */
class FakeAudio implements MusicAudio
{
    public loads: string[] = [];
    public plays: number = 0;
    public stops: number = 0;
    public volume: number = 1;
    public failing: Set<string> = new Set();
    public unlocked: boolean = true;
    public unlock: () => Promise<boolean> = () => Promise.resolve(true);
    public unloads: number = 0;

    constructor(private readonly _duration: number = 2)
    {}

    public load(url: string): Promise<MusicSample>
    {
        this.loads.push(url);

        if(this.failing.has(url)) return Promise.reject(new Error('404'));

        const sample: MusicSample = {
            duration: this._duration,
            play: (): MusicVoice =>
            {
                this.plays++;

                return { stop: () =>
                {
                    this.stops++;
                } };
            },
            schedule: (): MusicVoice => ({ stop: () => undefined }),
            isPlaying: () => false,
            unload: () => void this.unloads++
        };

        return Promise.resolve(sample);
    }

    public get time(): number
    {
        return 0;
    }

    public fade(): void
    {}

    public stopAll(): void
    {}

    public setVolume(volume: number): void
    {
        this.volume = volume;
    }

    public getVolume(): number
    {
        return this.volume;
    }
}

const urlOf = (sampleId: number): string => `samples/${ sampleId }.mp3`;

/** Lets the sample loads (resolved promises) finish. */
const settle = async (): Promise<void> =>
{
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

describe('wired sample helpers', () =>
{
    it('knows the sample ids a WIRED box can play', () =>
    {
        expect(isWiredSampleId(1)).toBe(true);
        expect(isWiredSampleId(648)).toBe(true);
        expect(isWiredSampleId(649)).toBe(false);
        expect(isWiredSampleId(736)).toBe(false);
        expect(isWiredSampleId(737)).toBe(true);
        expect(isWiredSampleId(754)).toBe(true);
        expect(isWiredSampleId(755)).toBe(false);
        expect(isWiredSampleId(0)).toBe(false);
        expect(isWiredSampleId(1.5)).toBe(false);
    });

    it('fills the download template', () =>
    {
        expect(getWiredSampleUrl('https://cdn/', 'dcr/sound_machine_sample_%typeid%.mp3', 746)).toBe('https://cdn/dcr/sound_machine_sample_746.mp3');
        expect(getWiredSampleUrl('', '', 1)).toBeNull();
    });
});

describe('WiredSamplePlayer', () =>
{
    beforeEach(() =>
    {
        vi.useFakeTimers();
        vi.setSystemTime(10_000);
    });

    afterEach(() =>
    {
        vi.useRealTimers();
    });

    it('downloads a sample once and plays it from the cache', async () =>
    {
        const audio = new FakeAudio(0.01);
        const player = new WiredSamplePlayer(urlOf, audio);

        player.setRoomId(5);

        expect(player.play(5, 3)).toBe(true);
        await settle();
        vi.advanceTimersByTime(100);
        expect(player.play(5, 3)).toBe(true);
        await settle();

        expect(audio.loads).toEqual([ 'samples/3.mp3' ]);
        expect(audio.plays).toBe(2);
    });

    it('drops the same sample within 30 ms and plays it after', async () =>
    {
        const audio = new FakeAudio(0.001);
        const player = new WiredSamplePlayer(urlOf, audio);

        player.setRoomId(5);

        expect(player.play(5, 10)).toBe(true);
        vi.advanceTimersByTime(WIRED_SAMPLE_REPEAT_MS);
        expect(player.play(5, 10)).toBe(false);
        expect(player.play(5, 11)).toBe(true);
        vi.advanceTimersByTime(1);
        expect(player.play(5, 10)).toBe(true);
        await settle();

        expect(audio.plays).toBe(3);
    });

    it('plays at most 6 samples at once and frees a slot when one ends', async () =>
    {
        const audio = new FakeAudio(2);
        const player = new WiredSamplePlayer(urlOf, audio);

        player.setRoomId(5);

        for(let i = 1; i <= WIRED_SAMPLE_MAX_CONCURRENT; i++) expect(player.play(5, i)).toBe(true);

        await settle();

        expect(player.play(5, 20)).toBe(false);
        expect(player.activeCount).toBe(6);

        vi.advanceTimersByTime(2001);

        expect(player.activeCount).toBe(0);
        expect(player.play(5, 20)).toBe(true);
        await settle();

        expect(audio.plays).toBe(7);
    });

    it('ignores other rooms and unknown samples; -1 means any room', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);

        player.setRoomId(5);

        expect(player.play(6, 1)).toBe(false);
        expect(player.play(5, 700)).toBe(false);
        expect(player.play(-1, 1)).toBe(true);
        await settle();

        expect(audio.loads).toEqual([ 'samples/1.mp3' ]);
    });

    it('stops every sample on a room change, also one still loading', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);

        player.setRoomId(5);
        player.play(5, 1);
        await settle();
        player.play(5, 2);

        player.setRoomId(6);
        await settle();

        expect(audio.plays).toBe(1);
        expect(audio.stops).toBe(1);
        expect(player.activeCount).toBe(0);
        expect(player.play(5, 3)).toBe(false);
        expect(player.play(6, 3)).toBe(true);
    });

    it('plays at the WIRED volume and not at all when muted', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);

        player.setRoomId(5);
        player.setVolume(0.4);

        expect(audio.volume).toBe(0.4);

        player.setVolume(0);

        expect(player.play(5, 1)).toBe(false);
        await settle();
        expect(audio.loads).toEqual([]);
    });

    it('frees the slot of a sample that fails to load', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);

        audio.failing.add('samples/4.mp3');
        player.setRoomId(5);

        expect(player.play(5, 4)).toBe(true);
        await settle();

        expect(player.activeCount).toBe(0);
        expect(audio.plays).toBe(0);
    });

    it('plays nothing without a url or after dispose', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(() => null, audio);

        expect(player.play(-1, 1)).toBe(true);
        await settle();
        expect(player.activeCount).toBe(0);

        player.dispose();

        expect(player.play(-1, 2)).toBe(false);
    });

    it('does not let everything asked for before the first click sound at once on that click', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);
        let click: (isHeard: boolean) => void = () => undefined;
        const clicked = new Promise<boolean>(resolve => (click = resolve));

        audio.unlocked = false;
        audio.unlock = () => clicked;

        for(let id = 1; id <= 4; id++) player.play(-1, id);

        await settle();
        expect(audio.plays).toBe(0);

        vi.advanceTimersByTime(20_000);
        audio.unlocked = true;
        click(true);
        await settle();
        await settle();

        expect(audio.plays).toBe(0);
        expect(player.activeCount).toBe(0);

        player.play(-1, 1);
        await settle();
        expect(audio.plays).toBe(1);
    });

    it('asks for a sample that is missing once in a while, not every time', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);

        audio.failing.add(urlOf(5));

        for(let i = 0; i < 5; i++)
        {
            player.play(-1, 5);
            await settle();
            await settle();
            vi.advanceTimersByTime(100);
        }

        expect(audio.loads).toHaveLength(1);

        vi.advanceTimersByTime(WIRED_SAMPLE_RETRY_MS);
        player.play(-1, 5);
        expect(audio.loads).toHaveLength(2);
    });

    it('keeps the samples used last and frees the others', async () =>
    {
        const audio = new FakeAudio();
        const player = new WiredSamplePlayer(urlOf, audio);
        const play = async (id: number) =>
        {
            player.play(-1, id);
            await settle();
            await settle();
            vi.advanceTimersByTime(3_000);
        };

        for(let id = 1; id <= WIRED_SAMPLE_MAX_CACHED; id++) await play(id);

        await play(1);
        await play(200);
        expect(audio.unloads).toBe(1);

        const loads = audio.loads.length;

        await play(1);
        expect(audio.loads).toHaveLength(loads);
        await play(2);
        expect(audio.loads).toHaveLength(loads + 1);
    });
});
