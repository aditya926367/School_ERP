// Admin > Communication > Announcements (GET/POST/PATCH /api/admin/announcements)
import CommunicationBoard from "../../../components/admin/CommunicationBoard";

export default function AdminAnnouncements() {
  return (
    <CommunicationBoard
      kind="announcements"
      breadcrumb="Communication / Announcements"
      title="Announcements"
      description="Share updates with the whole school, a group, or one class."
    />
  );
}
