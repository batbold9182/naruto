import type { Member, Room } from "../../rooms/Room";

/** The rooms every player shares. Story battles are private, one per player. */
export interface SharedRooms {
  /** Menus and countdowns: where players start and return to. Nobody gets hit here. */
  lobby: Room;
  /** Free-for-all practice, while the Dojo screen is open. */
  dojo: Room;
}

/** What every event handler gets: the member who sent the event, and the shared rooms. Their current room is `member.room`. */
export interface HandlerContext extends SharedRooms {
  member: Member;
}
