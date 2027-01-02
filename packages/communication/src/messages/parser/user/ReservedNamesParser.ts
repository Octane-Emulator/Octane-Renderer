import { IMessageDataWrapper, IMessageParser } from '@octane/api';

export interface IReservedName
{
    id: number;
    name: string;
}

/** The names the user had before that nobody else can take, and how many can be kept (0 while the hotel keeps none). */
export class ReservedNamesParser implements IMessageParser
{
    private _max = 0;
    private _names: IReservedName[] = [];

    public flush(): boolean
    {
        this._max = 0;
        this._names = [];
        return true;
    }

    public parse(wrapper: IMessageDataWrapper): boolean
    {
        if(!wrapper) return false;

        this._max = wrapper.readInt();

        let count = wrapper.readInt();

        while(count > 0)
        {
            this._names.push({ id: wrapper.readInt(), name: wrapper.readString() });
            count--;
        }

        return true;
    }

    public get max(): number
    {
        return this._max;
    }

    public get names(): IReservedName[]
    {
        return this._names;
    }
}
