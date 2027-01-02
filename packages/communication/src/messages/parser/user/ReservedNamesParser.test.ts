import { describe, expect, it } from 'vitest';
import { ReservedNamesParser } from './ReservedNamesParser';

describe('ReservedNamesParser', () =>
{
    it('reads how many can be kept and which are, anew each time', () =>
    {
        const parser = new ReservedNamesParser();
        const parse = (values: (number | string)[]) => parser.parse({
            readInt: () => values.shift() as number,
            readString: () => values.shift() as string
        } as never);

        parse([ 3, 2, 7, 'Ada', 5, 'Bo' ]);
        expect([ parser.max, parser.names ]).toEqual([ 3, [ { id: 7, name: 'Ada' }, { id: 5, name: 'Bo' } ] ]);

        parser.flush();
        parse([ 3, 0 ]);
        expect(parser.names).toEqual([]);
    });
});
