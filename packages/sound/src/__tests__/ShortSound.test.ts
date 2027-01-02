import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SoundboardChannel } from '../SoundboardChannel';

const nodes = () => ({ connect: vi.fn(), disconnect: vi.fn() });

/** As on an iPhone: silent until resumed inside a tap. */
class FakeContext
{
    public static last: FakeContext;
    public static inTap = false;

    public state = 'suspended';
    public destination = {};
    public sources: { buffer: unknown; onended: (() => void) | null; playbackRate: { value: number }; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
    public gains: { gain: { value: number } }[] = [];

    constructor()
    {
        FakeContext.last = this;
    }

    public resume = (): Promise<void> =>
    {
        if(!FakeContext.inTap) return new Promise(() => undefined);

        this.state = 'running';

        return Promise.resolve();
    };

    public decodeAudioData = async () => ({ length: 1000, numberOfChannels: 2, duration: 1 });
    public createBuffer = () => ({ isEmpty: true });

    public createBufferSource()
    {
        const source = { ...nodes(), buffer: null, onended: null, playbackRate: { value: 1 }, start: vi.fn(), stop: vi.fn() };

        this.sources.push(source);

        return source;
    }

    public createGain()
    {
        const gain = { ...nodes(), gain: { value: 1 } };

        this.gains.push(gain);

        return gain;
    }

    public get played()
    {
        return this.sources.filter(source => !(source.buffer as { isEmpty?: boolean }).isEmpty);
    }
}

class FakeAudio
{
    public static created: FakeAudio[] = [];

    public volume = 1;
    public muted = false;
    public onended: (() => void) | null = null;
    public onerror: (() => void) | null = null;
    public play = vi.fn(() => Promise.resolve());
    public pause = vi.fn();

    constructor(public src: string)
    {
        FakeAudio.created.push(this);
    }
}

const fetched = vi.fn();

const tap = () =>
{
    FakeContext.inTap = true;
    window.dispatchEvent(new Event('touchend'));
    FakeContext.inTap = false;
};

/** The module keeps its output and files: each test gets its own. */
const setup = async () =>
{
    vi.resetModules();

    const module = await import('../ShortSound');

    module.listenForSoundGestures();

    return module;
};

let stop: (() => void) | null = null;

describe('short sounds on an iPhone', () =>
{
    beforeEach(() =>
    {
        FakeAudio.created = [];
        fetched.mockReset().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
        vi.stubGlobal('AudioContext', FakeContext);
        vi.stubGlobal('Audio', FakeAudio);
        vi.stubGlobal('fetch', fetched);
    });

    afterEach(() =>
    {
        stop?.();
        stop = null;
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('plays a sound long after the tap that woke it up, and loads its file once', async () =>
    {
        const { createSound, stopListeningForSoundGestures } = await setup();

        stop = stopListeningForSoundGestures;
        tap();

        const sound = createSound('/pad.mp3');

        sound.volume = 0.3;
        sound.playbackRate = 1.5;
        await sound.play();
        await createSound('/pad.mp3').play();

        const context = FakeContext.last;

        expect(context.played).toHaveLength(2);
        expect(context.played[0].playbackRate.value).toBe(1.5);
        expect(context.gains[0].gain.value).toBe(0.3);
        expect(fetched).toHaveBeenCalledOnce();
        expect(FakeAudio.created).toHaveLength(0);

        sound.volume = 0.1;
        expect(context.gains[0].gain.value).toBe(0.1);
    });

    it('drops a sound asked for before the first tap, instead of playing it on that tap', async () =>
    {
        const { createSound, stopListeningForSoundGestures } = await setup();

        stop = stopListeningForSoundGestures;
        vi.useFakeTimers();

        const playing = expect(createSound('/pad.mp3').play()).rejects.toMatchObject({ name: 'NotAllowedError' });

        await vi.advanceTimersByTimeAsync(2000);
        await playing;

        tap();
        await vi.advanceTimersByTimeAsync(2000);
        expect(FakeContext.last.played).toHaveLength(0);
    });

    it('wakes up again after a phone call', async () =>
    {
        const { createSound, stopListeningForSoundGestures } = await setup();

        stop = stopListeningForSoundGestures;
        tap();
        FakeContext.last.state = 'interrupted';
        tap();
        await createSound('/pad.mp3').play();

        expect(FakeContext.last.played).toHaveLength(1);
    });

    it('plays a file of a server that does not let it be read through an audio element', async () =>
    {
        const { createSound, stopListeningForSoundGestures } = await setup();

        stop = stopListeningForSoundGestures;
        tap();
        fetched.mockRejectedValue(new TypeError('CORS'));

        const sound = createSound('https://elsewhere.example/pad.mp3');
        const ended = vi.fn();
        const failed = vi.fn();

        sound.volume = 0.4;
        sound.onended = ended;
        sound.onerror = failed;
        await sound.play();
        await sound.play();

        expect(fetched).toHaveBeenCalledOnce();
        expect(FakeAudio.created).toHaveLength(2);
        expect(FakeAudio.created[0].pause).toHaveBeenCalled();
        expect(FakeAudio.created[1].volume).toBe(0.4);

        FakeAudio.created[1].onended?.();
        FakeAudio.created[1].onerror?.();
        expect(ended).toHaveBeenCalledOnce();
        expect(failed).toHaveBeenCalledOnce();
    });

    it('does not start a sound that was stopped while it loaded, and frees a pad when it ends', async () =>
    {
        const { createSound, stopListeningForSoundGestures } = await setup();

        stop = stopListeningForSoundGestures;
        tap();

        const channel = new SoundboardChannel(createSound);
        const cut = channel.play('/pad.mp3', 0.8);

        channel.stop();
        await expect(cut).resolves.toBe(true);
        expect(FakeContext.last.played).toHaveLength(0);

        await expect(channel.play('/pad.mp3', 0.8)).resolves.toBe(true);

        const [ source ] = FakeContext.last.played;

        source.onended?.();
        channel.stop();
        expect(source.stop).not.toHaveBeenCalled();
    });
});
