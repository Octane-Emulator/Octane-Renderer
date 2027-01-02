import { IMessageComposer } from '@octane/api';

/** Plays the picnic show for everyone in the room, which its owner and staff may: a city, "staff" (short version), "stop" or nothing. Everyone gets a {@code PicnicShowEvent}. */
export class PlayPicnicShowComposer implements IMessageComposer<ConstructorParameters<typeof PlayPicnicShowComposer>>
{
    private _data: ConstructorParameters<typeof PlayPicnicShowComposer>;

    constructor(what: string)
    {
        this._data = [ what ];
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
