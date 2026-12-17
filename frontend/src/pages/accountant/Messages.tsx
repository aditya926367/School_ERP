// Accountant > Communication > Messages
// Same inbox as the teacher's Messages page, through /api/accountant/messages
// (an accountant can message admins, teachers, accountants and librarians).
import Messages from "../Teacher/Messages";
import "./accountantMessages.css";

export default function AccountantMessages() {
  return <Messages portal="accountant" />;
}
