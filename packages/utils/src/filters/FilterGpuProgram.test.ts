import { describe, expect, it } from 'vitest';
import { ChooserSelectionFilter } from './ChooserSelectionFilter';
import { PaletteMapFilter } from './PaletteMapFilter';
import { PlaneMaskFilter } from './PlaneMaskFilter';
import { WiredFilter } from './WiredFilter';

const FILTERS = {
    chooser: () => new ChooserSelectionFilter(),
    palette: () => new PaletteMapFilter({ palette: [ 0xFF0000 ], channel: PaletteMapFilter.CHANNEL_RED }),
    mask: () => new PlaneMaskFilter({}),
    wired: () => new WiredFilter({ lineColor: 0xFFFFFF, color: 0x000000 })
};

describe('our filters in WebGPU', () =>
{
    // Pixi leaves a filter without a WebGPU program out there, without a word.
    it.each(Object.entries(FILTERS))('has a program for it: %s', (_name, create) =>
    {
        const filter = create();

        expect(filter.gpuProgram).toBeTruthy();
        expect(filter.glProgram).toBeTruthy();
        expect(create().gpuProgram).toBe(filter.gpuProgram);
    });

    it.each(Object.entries(FILTERS))('binds what that program asks for, by the same names: %s', (_name, create) =>
    {
        const filter = create();
        const asked = Object.keys(filter.gpuProgram.layout[1] ?? {});

        expect(asked.filter(name => !(name in filter.resources))).toEqual([]);
    });

    it.each(Object.entries(FILTERS))('has its numbers in the order of that program: %s', (_name, create) =>
    {
        const filter = create();
        const source = filter.gpuProgram.fragment?.source ?? '';
        const group = /@group\(1\) @binding\(0\) var<uniform> (\w+): (\w+)/.exec(source);

        if(!group) return;

        const body = new RegExp(`struct ${ group[2] } \\{([^}]*)\\}`).exec(source)?.[1] ?? '';
        const structure = [ ...body.matchAll(/(\w+):([\w<>]+)/g) ].map(match => [ match[1], match[2] ]);
        const numbers = Object.entries(filter.resources[group[1]].uniformStructures as Record<string, { type: string }>);

        expect(numbers.map(([ name, { type } ]) => [ name, type ])).toEqual(structure);
    });

    it('has a palette whose bytes are read red first', () =>
    {
        expect(FILTERS.palette().resources.uLutTexture.format).toBe('rgba8unorm');
    });
});
