import { IRoomCaptureOptions, IRoomObject, IRoomObjectSprite } from '@octane/api';
import { describe, expect, it, vi } from 'vitest';
import { AvatarVisualization } from './object';
import { RoomSpriteCanvas } from './renderer/RoomSpriteCanvas';
import { RoomEngine } from './RoomEngine';

vi.mock('./GetRoomMessageHandler', () => ({
    GetRoomMessageHandler: () => ({})
}));

vi.mock('./GetRoomEngine', () => ({
    GetRoomEngine: () => null
}));

vi.mock('@octane/avatar', async importOriginal => ({
    ...(await importOriginal<typeof import('@octane/avatar')>()),
    GetAvatarRenderManager: () => ({ flushCompositions: () => undefined })
}));

const SHADOW = { shadow: true } as unknown as IRoomObjectSprite;
const BODY = {} as IRoomObjectSprite;

const avatar = (id: number, type: string) => ({
    id,
    type,
    visualization: Object.assign(Object.create(AvatarVisualization.prototype), { getSprite: () => SHADOW })
}) as unknown as IRoomObject;

const objects: Record<string, IRoomObject> = {
    me: avatar(1, 'user'),
    other: avatar(2, 'user'),
    bot: avatar(3, 'rentable_bot'),
    pet: { id: 4, type: 'pet' } as IRoomObject,
    chair: { id: 1, type: 'chair' } as IRoomObject,
    cursor: { id: -2, type: 'tile_cursor' } as IRoomObject
};

const shown = (options: IRoomCaptureOptions, sprite = BODY): string[] =>
{
    const getDisplayAsTexture = vi.fn();
    const engine = Object.create(RoomEngine.prototype) as RoomEngine;

    Object.assign(engine, { getRoomInstanceRenderingCanvas: () => ({ getDisplayAsTexture }) });
    engine.createTextureFromRoom(7, 1, null, { ownUserRoomId: 1, ...options });

    return Object.keys(objects).filter(name => getDisplayAsTexture.mock.calls[0][0](objects[name], sprite));
};

describe('pictures of the room by layer', () =>
{
    it('never shows the tile cursor, and everything else unless asked', () =>
    {
        expect(shown({})).toEqual([ 'me', 'other', 'bot', 'pet', 'chair' ]);
    });

    it('shows one layer: the own avatar, people and bots, or all but those', () =>
    {
        expect(shown({ layer: 'me' })).toEqual([ 'me' ]);
        expect(shown({ layer: 'avatars' })).toEqual([ 'me', 'other', 'bot' ]);
        expect(shown({ layer: 'noavatars' })).toEqual([ 'pet', 'chair' ]);
        expect(shown({ layer: 'avatars', hideOwnUser: true })).toEqual([ 'other', 'bot' ]);
    });

    it('leaves the shadows out', () =>
    {
        expect(shown({ hideShadows: true }, SHADOW)).toEqual([ 'pet', 'chair' ]);
        expect(shown({ hideShadows: true })).toContain('me');
    });

    it('hides the sprites of the others only while it draws', () =>
    {
        const canvas = Object.create(RoomSpriteCanvas.prototype);
        const children = [ { visible: true }, { visible: true }, { visible: false } ];

        Object.assign(canvas, {
            _activeSpriteCount: 3,
            _spriteCount: 3,
            _display: { getChildAt: (index: number) => children[index] },
            _container: { getRoomObject: (id: number) => ({ id }) },
            _sortableSprites: [ 1, 2, 3 ].map(id => ({ name: `${ id }`, sprite: BODY }))
        });

        const drawn = canvas.withSpritesHidden((object: IRoomObject) => (object.id === 1), () => children.map(child => child.visible));

        expect(drawn).toEqual([ true, false, false ]);
        expect(children.map(child => child.visible)).toEqual([ true, true, false ]);
    });
});
