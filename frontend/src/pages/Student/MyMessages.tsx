// Student > Messages
// Same inbox as the teacher's Messages page, through /api/student/messages.
// A student can message the school admins and their own class teacher (backend rule).
import Messages from "../Teacher/Messages";

export default function MyMessages() {
  return <Messages portal="student" />;
}
