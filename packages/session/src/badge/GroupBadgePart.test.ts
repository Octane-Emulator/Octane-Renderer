import { describe, expect, it } from 'vitest';
import { GroupBadgePart } from './GroupBadgePart';

describe('GroupBadgePart codes', () =>
{
    it('pads the written number of an alternate symbol', () =>
    {
        expect(GroupBadgePart.getCode(GroupBadgePart.SYMBOL, 103, 5, 4)).toBe('t03054');
        expect(GroupBadgePart.getCode(GroupBadgePart.SYMBOL, 112, 5, 4)).toBe('t12054');
    });

    it('keeps the codes of bases and plain symbols', () =>
    {
        expect(GroupBadgePart.getCode(GroupBadgePart.BASE, 3, 11, 0)).toBe('b03110');
        expect(GroupBadgePart.getCode(GroupBadgePart.SYMBOL, 42, 5, 4)).toBe('s42054');
    });

    it('reads the codes of today and older ones, with or without a place', () =>
    {
        const read = (code: string) => GroupBadgePart.fromCode(code).map(part => [ part.type, part.key, part.color, part.position ]);

        expect(read('b001020s120138')).toEqual([ [ 'b', 1, 2, 0 ], [ 's', 120, 13, 8 ] ]);
        expect(read('b01024s05133t07012')).toEqual([ [ 'b', 1, 2, 4 ], [ 's', 5, 13, 3 ], [ 't', 107, 1, 2 ] ]);
        expect(read('b0503Xs09114')).toEqual([ [ 'b', 5, 3, 0 ], [ 's', 9, 11, 4 ] ]);
        expect(read('b0503s0911')).toEqual([ [ 'b', 5, 3, 0 ], [ 's', 9, 11, 0 ] ]);
    });
});
