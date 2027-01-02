import { IMessageComposer } from '@octane/api';

/** Lets go of one of those names, for anybody to take. The answer is a {@code ReservedNamesEvent}. */
export class ReleaseReservedNameComposer implements IMessageComposer<ConstructorParameters<typeof ReleaseReservedNameComposer>>
{
    private _data: ConstructorParameters<typeof ReleaseReservedNameComposer>;

    constructor(nameId: number)
    {
        this._data = [ nameId ];
    }

    public getMessageArray()
    {
        return this._data;
    }

    public dispose(): void
    {
        return;
    }
}
