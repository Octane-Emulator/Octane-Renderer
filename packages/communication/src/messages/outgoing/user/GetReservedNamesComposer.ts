import { IMessageComposer } from '@octane/api';

/** Asks which of the names the user had before are kept for them. The answer is a {@code ReservedNamesEvent}. */
export class GetReservedNamesComposer implements IMessageComposer<ConstructorParameters<typeof GetReservedNamesComposer>>
{
    private _data: ConstructorParameters<typeof GetReservedNamesComposer>;

    constructor()
    {
        this._data = [];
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
