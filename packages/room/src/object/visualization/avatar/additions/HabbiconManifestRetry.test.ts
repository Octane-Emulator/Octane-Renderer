import { afterEach, describe, expect, it, vi } from 'vitest';
import { HabbiconAssetManager } from './HabbiconAssetManager';

type Internals = {
    getBaseUrl: () => string;
    loadImage: (url: string) => Promise<HTMLImageElement | null>;
};

const manifest = { habbicons: [ { id: 7, name: 'duck', width: 40, height: 40 } ], collectionIcons: [] as unknown[] };

const freshManager = () =>
{
    const manager = new (HabbiconAssetManager as unknown as { new(): HabbiconAssetManager })();
    const internals = manager as unknown as Internals;

    vi.spyOn(internals, 'getBaseUrl').mockReturnValue('https://cdn.example/habbicons/');
    vi.spyOn(internals, 'loadImage').mockResolvedValue({} as HTMLImageElement);

    return manager;
};

describe('HabbiconAssetManager manifest', () =>
{
    afterEach(() =>
    {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('tries a failed manifest again after a pause', async () =>
    {
        const fetchManifest = vi.fn()
            .mockResolvedValueOnce({ ok: false })
            .mockResolvedValueOnce({ ok: true, json: async () => manifest });
        let now = 1_000;

        vi.stubGlobal('fetch', fetchManifest);
        vi.spyOn(Date, 'now').mockImplementation(() => now);

        const manager = freshManager();

        await manager.preload();
        expect(manager.getNameKey(7)).toBe('');

        // Within the pause the failure is not retried on every bubble.
        await manager.preload();
        expect(fetchManifest).toHaveBeenCalledTimes(1);

        // The first failure used to stay cached until the page was reloaded.
        now += 30_000;
        await manager.preload();
        expect(fetchManifest).toHaveBeenCalledTimes(2);
        expect(manager.getNameKey(7)).toBe('duck');
    });

    it('loads a good manifest once', async () =>
    {
        const fetchManifest = vi.fn().mockResolvedValue({ ok: true, json: async () => manifest });

        vi.stubGlobal('fetch', fetchManifest);

        const manager = freshManager();

        await manager.preload();
        await manager.preload();

        expect(fetchManifest).toHaveBeenCalledTimes(1);
    });

    it('tries again after a pause when the sheet with the pictures did not load', async () =>
    {
        const fetchManifest = vi.fn().mockResolvedValue({ ok: true, json: async () => manifest });
        let now = 1_000;

        vi.stubGlobal('fetch', fetchManifest);
        vi.spyOn(Date, 'now').mockImplementation(() => now);

        const manager = freshManager();
        const loadImage = vi.spyOn(manager as unknown as Internals, 'loadImage').mockResolvedValue(null);

        await manager.preload();
        now += 30_000;
        loadImage.mockResolvedValue({} as HTMLImageElement);
        await manager.preload();

        // A missing sheet counted as loaded, so every habbicon stayed empty until the page was reloaded.
        expect(fetchManifest).toHaveBeenCalledTimes(2);
    });

    it('tries a failed animation again after a pause, not on every frame', async () =>
    {
        const animated = { id: 7, frameCount: 2, frameData: [ { id: 0 }, { id: 1 } ], animation: { steps: [ { sourceFrame: 0, durationMs: 100 } ] } };
        let now = 1_000;

        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ habbicons: [ animated ] }) }));
        vi.spyOn(Date, 'now').mockImplementation(() => now);

        const manager = freshManager();
        const loadImage = vi.spyOn(manager as unknown as Internals, 'loadImage').mockImplementation(url => Promise.resolve((url.includes('/animation/') ? null : {}) as HTMLImageElement));
        const animationLoads = () => loadImage.mock.calls.filter(([ url ]) => url.includes('/animation/')).length;

        vi.spyOn(manager as unknown as { createFrameCanvas: () => null }, 'createFrameCanvas').mockReturnValue(null);

        await manager.preload();

        for(let i = 0; i < 3; i++)
        {
            manager.getRuntimeAsset(7);
            await new Promise(resolve => setTimeout(resolve, 0));
        }

        expect(animationLoads()).toBe(1);

        now += 30_000;
        manager.getRuntimeAsset(7);

        expect(animationLoads()).toBe(2);
    });
});
