import { AssetManager } from '@octane/assets';
import { describe, expect, it } from 'vitest';
import { AvatarFigureContainer } from './AvatarFigureContainer';
import { AvatarImage } from './AvatarImage';
import { AvatarStructure } from './AvatarStructure';
import { ActiveActionData } from './actions';
import { AssetAliasCollection } from './alias';
import { HabboAvatarActions } from './data/HabboAvatarActions';
import { HabboAvatarGeometry } from './data/HabboAvatarGeometry';
import { HabboAvatarPartSets } from './data/HabboAvatarPartSets';

const withoutPartSet = (...setTypes: string[]) => ({
    ...HabboAvatarPartSets.partSets,
    partSet: HabboAvatarPartSets.partSets.partSet.filter(part => !setTypes.includes(part.setType))
});

const structureWith = (partSets: object, actions: object = HabboAvatarActions) =>
{
    const structure = new AvatarStructure(null);

    structure.initGeometry(HabboAvatarGeometry.geometry);
    structure.initActions(null, actions);
    structure.initPartSets(partSets);

    return structure;
};

const avatarOf = (structure: AvatarStructure) => new AvatarImage(structure, new AssetAliasCollection(null, new AssetManager()), null, 'h', null);

describe('AvatarStructure', () =>
{
    it('reads part sets that have no right or left hand item', () =>
    {
        const structure = new AvatarStructure(null);

        // Used to throw: the 'ri' and 'li' part definitions were taken to exist.
        expect(structure.initPartSets(withoutPartSet('ri', 'li'))).toBe(true);
        expect(structure.partData.getPartDefinition('ri')).toBeNull();
    });

    it('still appends the hand items to the figure when the part sets have them', () =>
    {
        const structure = new AvatarStructure(null);

        structure.initPartSets(HabboAvatarPartSets.partSets);

        expect(structure.partData.getPartDefinition('ri')?.appendToFigure).toBe(true);
        expect(structure.partData.getPartDefinition('li')?.appendToFigure).toBe(true);
    });

    it('has no item ids when the actions have no CarryItem', () =>
    {
        const structure = structureWith(HabboAvatarPartSets.partSets, {
            ...HabboAvatarActions,
            actions: HabboAvatarActions.actions.filter(action => action.id !== 'CarryItem')
        });

        // Used to throw reading the params of a missing CarryItem definition.
        expect(structure.getItemIds()).toEqual([]);
    });

    it('lists the CarryItem params as item ids', () =>
    {
        const structure = structureWith(HabboAvatarPartSets.partSets, {
            ...HabboAvatarActions,
            actions: HabboAvatarActions.actions.map(action => (action.id === 'CarryItem') ? { ...action, params: [ { id: 'default', value: '1' }, { id: 'coffee', value: '7' } ] } : action)
        });

        expect(structure.getItemIds()).toEqual([ '7' ]);
    });

    describe('a dance with an effect on', () =>
    {
        // As in the HabboAvatarActions.json of a hotel: effect 1 stands still, effect 5 has a rule of its own.
        const structureThatPrevents = (...prevents: string[]) => structureWith(HabboAvatarPartSets.partSets, {
            actions: [
                { id: 'Default', state: 'std', precedence: 1000, main: true, isDefault: true, geometryType: 'vertical', activePartSet: 'figure', assetPartDefinition: 'std' },
                { id: 'Dance', state: 'dance', precedence: 230, animation: true, geometryType: 'vertical', activePartSet: 'figure', assetPartDefinition: 'std' },
                { id: 'AvatarEffect', state: 'fx', precedence: 220, animation: true, geometryType: 'vertical', assetPartDefinition: 'std', prevents, types: [ { id: '1', animated: false }, { id: '5', animated: false, prevents: [ 'dance' ] } ] }
            ]
        });

        const dancingWith = (structure: AvatarStructure, effect: string) =>
        {
            const avatar = avatarOf(structure);

            avatar.initActionAppends();
            avatar.appendAction('dance', '1');
            avatar.appendAction('fx', effect);
            avatar.endActionAppends();

            return avatar;
        };

        it('is kept from being shown by the actions of the hotel, for all effects or for one', () =>
        {
            const none = structureThatPrevents('dance', 'laugh');
            const most = structureThatPrevents('laugh');

            expect(none.isActionPrevented('fx', '1', 'dance')).toBe(true);
            expect(most.isActionPrevented('fx', '1', 'dance')).toBe(false);
            expect(most.isActionPrevented('fx', '5', 'dance')).toBe(true);
            expect(most.isActionPrevented('nothing', '5', 'dance')).toBe(false);
        });

        it('goes on moving when the effect itself stands still', () =>
        {
            expect(dancingWith(structureThatPrevents(), '1').isAnimating()).toBe(true);
            expect(dancingWith(structureThatPrevents('dance'), '1').isAnimating()).toBe(false);
        });
    });

    it('leaves out an active hand item the part sets do not define', () =>
    {
        const figure = new AvatarFigureContainer('hd-180-1');
        const action = new ActiveActionData('cri', '1');
        const complete = structureWith(HabboAvatarPartSets.partSets);

        action.definition = complete.getActionDefinition('CarryItem');

        const carried = complete.getParts('rightitem', figure, action, 'vertical', 2, [], avatarOf(complete));

        expect(carried.map(part => part.partType)).toEqual([ 'ri' ]);

        // Used to throw reading appendToFigure of the missing 'ri' part definition.
        const partial = structureWith(withoutPartSet('ri'));

        expect(partial.getParts('rightitem', figure, action, 'vertical', 2, [], avatarOf(partial))).toEqual([]);
    });
});
