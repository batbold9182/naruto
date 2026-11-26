import type { Member, Room } from "../../rooms/Room";

/** What every event handler gets: the member who sent the event and their room. */
export interface HandlerContext {
  member: Member;
  room: Room;
}
