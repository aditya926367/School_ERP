// Admin > Communication > Messages
// Same inbox as the teacher's Messages page, through /api/admin/messages
// (an admin can message every staff member, student and parent with a login).
import Messages from "../../Teacher/Messages";

export default function AdminMessages() {
  return <Messages portal="admin" />;
}
