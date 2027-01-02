import { IMessageDataWrapper, IMessageParser } from '@octane/api';

/** The picnic show that plays in a room: a city, "staff" for the short version, nothing for the usual one or "stop". */
export class PicnicShowParser implements IMessageParser
{
    private _roomId = 0;
    private _what = '';
    private _elapsed = 0;

    public flush(): boolean
    {
        this._roomId = 0;
        this._what = '';
        this._elapsed = 0;
        return true;
    }

    public parse(wrapper: IMessageDataWrapper): boolean
    {
        if(!wrapper) return false;

        this._roomId = wrapper.readInt();
        this._what = wrapper.readString();
        this._elapsed = wrapper.readInt();

        return true;
    }

    public get roomId(): number
    {
        return this._roomId;
    }

    public get what(): string
    {
        return this._what;
    }

    /** For how many milliseconds it has been on already. */
    public get elapsed(): number
    {
        return this._elapsed;
    }
}
