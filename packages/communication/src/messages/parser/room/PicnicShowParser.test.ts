import { describe, expect, it } from 'vitest';
import { PicnicShowParser } from './PicnicShowParser';

describe('PicnicShowParser', () =>
{
    it('reads the room, what plays and for how long already', () =>
    {
        const parser = new PicnicShowParser();
        const values: (number | string)[] = [ 12, 'new york', 2500 ];

        parser.parse({
            readInt: () => values.shift() as number,
            readString: () => values.shift() as string
        } as never);

        expect([ parser.roomId, parser.what, parser.elapsed ]).toEqual([ 12, 'new york', 2500 ]);
    });
});
