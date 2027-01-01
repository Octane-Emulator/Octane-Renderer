import { IAnimation } from '@octane/api';
import { describe, expect, it } from 'vitest';
import { SpriteDataContainer } from './SpriteDataContainer';

describe('SpriteDataContainer', () =>
{
    it('has no offset for a direction the effect leaves out', () =>
    {
        const sprite = new SpriteDataContainer({} as IAnimation, { id: 'fx', directions: 1, directionList: [ { id: 2, dx: 4, dy: 5, dz: 6 } ] });

        expect([ sprite.getDirectionOffsetX(2), sprite.getDirectionOffsetY(2), sprite.getDirectionOffsetZ(2) ]).toEqual([ 4, 5, 6 ]);

        // Directions below the highest one answered undefined, and the sprite's place became NaN.
        expect([ sprite.getDirectionOffsetX(0), sprite.getDirectionOffsetY(0), sprite.getDirectionOffsetZ(0) ]).toEqual([ 0, 0, 0 ]);
        expect([ sprite.getDirectionOffsetX(7), sprite.getDirectionOffsetY(7), sprite.getDirectionOffsetZ(7) ]).toEqual([ 0, 0, 0 ]);
    });
});
