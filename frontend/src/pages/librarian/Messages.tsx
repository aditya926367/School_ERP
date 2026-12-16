// Librarian > Communication > Messages
// Same inbox as the teacher's Messages page, through /api/library/messages
// (a librarian can message admins, teachers, accountants and librarians).
// Kept outside pages/admin/library on purpose: that folder belongs to the library module.
import Messages from "../Teacher/Messages";

export default function LibrarianMessages() {
  return <Messages portal="library" />;
}
