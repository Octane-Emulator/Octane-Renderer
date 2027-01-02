import { IMessageEvent } from '@octane/api';
import { MessageEvent } from '@octane/events';
import { ReservedNamesParser } from '../../parser';

export class ReservedNamesEvent extends MessageEvent implements IMessageEvent
{
    constructor(callBack: Function)
    {
        super(callBack, ReservedNamesParser);
    }

    public getParser(): ReservedNamesParser
    {
        return this.parser as ReservedNamesParser;
    }
}
