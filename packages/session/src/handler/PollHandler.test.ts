import { IConnection, IRoomHandlerListener } from '@octane/api';
import { PollErrorEvent } from '@octane/communication';
import { GetEventDispatcher, RoomSessionPollEvent } from '@octane/events';
import { describe, expect, it, vi } from 'vitest';
import { PollHandler } from './PollHandler';

describe('PollHandler', () =>
{
    it('reports a poll that could not be loaded, after the flush every packet starts with', () =>
    {
        const addMessageEvent = vi.fn<(event: unknown) => void>();
        const seen = vi.fn();
        const handler = new PollHandler({ addMessageEvent } as unknown as IConnection, { getSession: () => ({}) } as unknown as IRoomHandlerListener);
        const event = addMessageEvent.mock.calls.map(call => call[0]).find(added => (added instanceof PollErrorEvent));

        if(!event) throw new Error('the handler does not listen for poll errors');

        const parser = new (event.parserClass as new () => { flush(): boolean; parse(wrapper: unknown): boolean })();

        handler.setRoomId(5);
        GetEventDispatcher().addEventListener(RoomSessionPollEvent.ERROR, seen);

        expect(parser.flush()).toBe(true);
        expect(parser.parse({})).toBe(true);

        Object.assign(event, { parser });
        event.callBack?.(event);

        expect(seen).toHaveBeenCalledOnce();

        GetEventDispatcher().removeEventListener(RoomSessionPollEvent.ERROR, seen);
    });
});
