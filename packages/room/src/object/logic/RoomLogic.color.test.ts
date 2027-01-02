import { IRoomObjectController, IRoomObjectModel, RoomObjectVariable } from '@octane/api';
import { ColorConverter } from '@octane/utils';
import { describe, expect, it } from 'vitest';
import { ObjectRoomColorUpdateMessage } from '../../messages';
import { RoomLogic } from './RoomLogic';

describe('RoomLogic background colour', () =>
{
    it('starts the next change from the colour the room has', () =>
    {
        const store = new Map<string, unknown>();
        const model = {
            getValue: (key: string) => store.get(key),
            setValue: (key: string, value: unknown) => store.set(key, value)
        } as unknown as IRoomObjectModel;
        const logic = new RoomLogic();
        const color = () => store.get(RoomObjectVariable.ROOM_BACKGROUND_COLOR);

        logic.setObject({ model, setLogic: () => null } as unknown as IRoomObjectController);

        logic.update(1000);
        logic.processUpdateMessage(new ObjectRoomColorUpdateMessage(ObjectRoomColorUpdateMessage.BACKGROUND_COLOR, 0xFF0000, 120, false));
        logic.update(3000);

        const reached = color();

        expect(reached).toBe(ColorConverter.hslToRGB((ColorConverter.rgbToHSL(0xFF0000) & 0xFFFF00) + 120));

        // The second change began at the white the room was before the first one.
        logic.processUpdateMessage(new ObjectRoomColorUpdateMessage(ObjectRoomColorUpdateMessage.BACKGROUND_COLOR, 0x0000FF, 120, false));
        logic.update(3000);

        expect(color()).toBe(reached);
    });
});
