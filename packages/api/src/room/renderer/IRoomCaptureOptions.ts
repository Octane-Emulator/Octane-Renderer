/** What a picture of the whole room shows (AIR's `:screenshot` words); what is left out still counts for its size. */
export interface IRoomCaptureOptions
{
    /** Only the own avatar, only the people and bots, or everything but those; everything when absent. */
    layer?: 'me' | 'avatars' | 'noavatars' | null;
    /** Leaves out the own avatar. */
    hideOwnUser?: boolean;
    /** Leaves out the shadows under avatars. */
    hideShadows?: boolean;
    /** The room index of the own avatar. */
    ownUserRoomId?: number;
    /** Only the part of the room on screen, as it is zoomed and moved. */
    viewOnly?: boolean;
}
