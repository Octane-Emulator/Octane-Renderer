import { IMessageEvent } from '@octane/api';
import { MessageEvent } from '@octane/events';
import { PicnicShowParser } from '../../parser';

export class PicnicShowEvent extends MessageEvent implements IMessageEvent
{
    constructor(callBack: Function)
    {
        super(callBack, PicnicShowParser);
    }

    public getParser(): PicnicShowParser
    {
        return this.parser as PicnicShowParser;
    }
}
