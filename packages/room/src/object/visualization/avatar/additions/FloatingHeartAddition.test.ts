import { IRoomObjectSprite } from '@octane/api';
import { Texture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvatarVisualization } from '../AvatarVisualization';
import { FloatingHeartAddition } from './FloatingHeartAddition';

const { clock } = vi.hoisted(() => ({ clock: { now: 0 } }));

vi.mock('@octane/utils', async importOriginal => ({
    ...(await importOriginal<object>()),
    GetTickerTime: () => clock.now
}));

vi.mock('@octane/assets', async importOriginal => ({
    ...(await importOriginal<object>()),
    GetAssetManager: () => ({ getTexture: () => Texture.WHITE })
}));

describe('FloatingHeartAddition', () =>
{
    afterEach(() =>
    {
        clock.now = 0;
    });

    it('floats all the way when the avatar is redrawn just as the heart has faded in', () =>
    {
        const heart = new FloatingHeartAddition(1, 2, { angle: 90, posture: 'std' } as unknown as AvatarVisualization);
        const sprite = { visible: false, alpha: 0 } as unknown as IRoomObjectSprite;

        heart.update(sprite, 64);
        clock.now = 400;

        // The start and ten steps of 0.1 (just short of 1 in floating point): the next step ends the fade.
        for(let i = 0; i < 11; i++) heart.animate(sprite);

        heart.update(sprite, 64);

        let steps = 0;

        while(sprite.visible && (steps < 100))
        {
            heart.animate(sprite);
            steps++;
        }

        // It began at the end of the float and was gone after two or three steps.
        expect(steps).toBeGreaterThanOrEqual(20);
        expect(steps).toBeLessThan(100);
    });
});
