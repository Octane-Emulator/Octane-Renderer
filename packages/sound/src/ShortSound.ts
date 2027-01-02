/** What is used of an audio element, so that one can stand in for a `ShortSound`. */
export type SoundElement = Pick<HTMLAudioElement, 'volume' | 'muted' | 'currentTime' | 'playbackRate' | 'defaultPlaybackRate' | 'preservesPitch' | 'onended' | 'onerror' | 'play' | 'pause' | 'load' | 'removeAttribute'>;

/** A sound the browser does not let go within this many ms is dropped, so they do not all sound at once on a later tap. */
export const SHORT_SOUND_MAX_WAIT_MS = 1000;

/** A file that could not be read is played through an audio element for this many ms before it is read again. */
export const SHORT_SOUND_RETRY_MS = 60_000;

/** Decoded bytes kept in all, and of one file at most: a minute of stereo takes about 23 MB, and a phone has little. */
const MAX_CACHED_BYTES = 32 * 1024 * 1024;
const MAX_CACHED_FILE_BYTES = 8 * 1024 * 1024;

const GESTURES = [ 'pointerdown', 'touchend', 'click', 'keydown' ] as const;

let context: AudioContext | null = null;
let cachedBytes = 0;
const cached: Map<string, AudioBuffer> = new Map();
const loading: Map<string, Promise<AudioBuffer | null>> = new Map();
const failedAt: Map<string, number> = new Map();

const isSupported = (): boolean => (typeof AudioContext !== 'undefined');

const getContext = (): AudioContext => (context ??= new AudioContext());

const bytesOf = (buffer: AudioBuffer): number => (buffer.length * buffer.numberOfChannels * 4);

const wake = (): void =>
{
    try
    {
        const current = getContext();

        if(current.state === 'running') return;

        current.resume().catch(() => undefined);

        // An empty sound played in the tap itself: older iPhones need one before they play any other.
        const source = current.createBufferSource();

        source.buffer = current.createBuffer(1, 1, 22050);
        source.connect(current.destination);
        source.start(0);
    }
    catch
    {
        // A browser that gives no output: the sounds go through audio elements.
    }
};

/** Wakes the sound up on the player's taps and keys: the first one, and again after a call or a locked screen. */
export const listenForSoundGestures = (): void =>
{
    if(!isSupported() || (typeof window === 'undefined')) return;

    for(const type of GESTURES) window.addEventListener(type, wake, { capture: true, passive: true });
};

export const stopListeningForSoundGestures = (): void =>
{
    if(typeof window === 'undefined') return;

    for(const type of GESTURES) window.removeEventListener(type, wake, { capture: true });
};

/** Whether the output runs, after waiting for it a moment. */
const isAwake = async (): Promise<boolean> =>
{
    const current = getContext();

    if(current.state === 'running') return true;

    let timer: ReturnType<typeof setTimeout> | undefined;

    // Without a tap resume() stays unanswered until there is one.
    await Promise.race([
        current.resume().catch(() => undefined),
        new Promise<void>(resolve => (timer = setTimeout(resolve, SHORT_SOUND_MAX_WAIT_MS)))
    ]);
    clearTimeout(timer);

    return ((current.state as AudioContextState) === 'running');
};

const keep = (url: string, buffer: AudioBuffer): void =>
{
    const bytes = bytesOf(buffer);

    if(bytes > MAX_CACHED_FILE_BYTES) return;

    cached.set(url, buffer);
    cachedBytes += bytes;

    for(const [ oldUrl, oldBuffer ] of cached)
    {
        if(cachedBytes <= MAX_CACHED_BYTES) return;

        cached.delete(oldUrl);
        cachedBytes -= bytesOf(oldBuffer);
    }
};

const fetchBuffer = async (url: string): Promise<AudioBuffer | null> =>
{
    try
    {
        const response = await fetch(url);

        if(!response.ok) throw new Error(`HTTP ${ response.status }`);

        const buffer = await getContext().decodeAudioData(await response.arrayBuffer());

        failedAt.delete(url);
        keep(url, buffer);

        return buffer;
    }
    catch
    {
        failedAt.set(url, Date.now());

        return null;
    }
    finally
    {
        loading.delete(url);
    }
};

/** The decoded file, or null when it cannot be read (another server that does not allow it, a missing file). */
const loadBuffer = (url: string): Promise<AudioBuffer | null> =>
{
    const buffer = cached.get(url);

    if(buffer)
    {
        // The last one used is the last one to go.
        cached.delete(url);
        cached.set(url, buffer);

        return Promise.resolve(buffer);
    }

    const failed = failedAt.get(url);

    if((failed !== undefined) && ((Date.now() - failed) < SHORT_SOUND_RETRY_MS)) return Promise.resolve(null);

    const running = loading.get(url);

    if(running !== undefined) return running;

    const request = fetchBuffer(url);

    loading.set(url, request);

    return request;
};

/**
 * A sound played through Web Audio, used as an audio element is. Safari, and so every browser on an iPhone, plays no
 * audio element that does not start in a tap, and most sounds of the hotel start when something happens in it. A Web
 * Audio output woken up once by a tap plays everything after that, and there the volume works too.
 *
 * A file that only an audio element may read (one of another server, without its permission) is played through one.
 */
export class ShortSound implements SoundElement
{
    public onended: SoundElement['onended'] = null;
    public onerror: SoundElement['onerror'] = null;
    public currentTime: number = 0;
    public playbackRate: number = 1;
    public defaultPlaybackRate: number = 1;
    /** Web Audio always lets the pitch follow the speed; this is for the element standing in. */
    public preservesPitch: boolean = true;

    private _volume: number = 1;
    private _muted: boolean = false;
    /** Counts the plays and stops, so a play still loading knows that it is over. */
    private _turn: number = 0;
    private _source: AudioBufferSourceNode | null = null;
    private _gain: GainNode | null = null;
    private _element: HTMLAudioElement | null = null;

    constructor(private readonly _url: string)
    {}

    public get volume(): number
    {
        return this._volume;
    }

    public set volume(volume: number)
    {
        this._volume = volume;
        this.updateLevel();
    }

    public get muted(): boolean
    {
        return this._muted;
    }

    public set muted(muted: boolean)
    {
        this._muted = muted;
        this.updateLevel();
    }

    /** Plays it from the start. Rejects as an element does: cut off while loading, or not allowed to sound yet. */
    public async play(): Promise<void>
    {
        this.pause();

        const turn = this._turn;
        const buffer = await loadBuffer(this._url);

        this.assertTurn(turn);

        if(!buffer) return this.playElement();

        const awake = await isAwake();

        this.assertTurn(turn);

        if(!awake) throw new DOMException('The browser allows no sound before the first tap', 'NotAllowedError');

        this.start(buffer);
    }

    public pause(): void
    {
        this._turn++;

        if(this._source)
        {
            this._source.onended = null;
            this._source.stop();
            this.disconnect();
        }

        if(this._element)
        {
            this._element.onended = null;
            this._element.onerror = null;
            this._element.pause();
            this._element = null;
        }
    }

    /** Nothing to free here: an element goes on downloading until it is given another source. */
    public load(): void
    {}

    public removeAttribute(): void
    {}

    private start(buffer: AudioBuffer): void
    {
        const output = getContext();
        const source = output.createBufferSource();

        this._source = source;
        this._gain = output.createGain();
        this.updateLevel();

        source.buffer = buffer;
        source.playbackRate.value = this.playbackRate;
        source.connect(this._gain);
        this._gain.connect(output.destination);
        source.onended = () =>
        {
            this.disconnect();
            this.report(this.onended);
        };
        source.start(0);
    }

    private playElement(): Promise<void>
    {
        const element = new Audio(this._url);

        this._element = element;
        element.preservesPitch = this.preservesPitch;
        element.defaultPlaybackRate = this.defaultPlaybackRate;
        element.playbackRate = this.playbackRate;
        element.onended = () => this.report(this.onended);
        element.onerror = () => this.report(this.onerror);
        this.updateLevel();

        return element.play();
    }

    private updateLevel(): void
    {
        if(this._gain) this._gain.gain.value = (this._muted ? 0 : this._volume);

        if(!this._element) return;

        this._element.volume = this._volume;
        this._element.muted = this._muted;
    }

    private disconnect(): void
    {
        this._source?.disconnect();
        this._gain?.disconnect();
        this._source = null;
        this._gain = null;
    }

    private report(handler: unknown): void
    {
        if(typeof handler === 'function') handler.call(this);
    }

    private assertTurn(turn: number): void
    {
        if(turn !== this._turn) throw new DOMException('The sound was stopped while it loaded', 'AbortError');
    }
}

/** A short sound, or a plain audio element in a browser without Web Audio. */
export const createSound = (url: string): SoundElement => (isSupported() ? new ShortSound(url) : new Audio(url));
