import { IMessageDataWrapper, IMessageParser } from '@octane/api';

export class PollErrorParser implements IMessageParser
{
    flush(): boolean
    {
        return true;
    }

    parse(wrapper: IMessageDataWrapper): boolean
    {
        return true;
    }
}
